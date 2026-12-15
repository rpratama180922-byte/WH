"""Leakage-safe, standard-library direct multi-horizon LSTM forecasting."""

from __future__ import annotations

import math
import statistics
from datetime import datetime, timezone
from typing import Dict, List, Sequence, Tuple


def chronological_split(n: int, train: float = 0.70, validation: float = 0.15) -> Tuple[int, int]:
    if n < 60:
        raise ValueError("Minimal 60 bar historis diperlukan untuk forecasting.")
    if train <= 0 or validation <= 0 or train + validation >= 1:
        raise ValueError("Pembagian train/validation/holdout tidak valid.")
    train_end = int(n * train)
    validation_end = int(n * (train + validation))
    if train_end < 30 or validation_end - train_end < 10 or n - validation_end < 10:
        raise ValueError("Data tidak cukup untuk split temporal 70/15/15.")
    return train_end, validation_end


def normalize_and_validate_bars(bars: Sequence[Dict]) -> List[Dict]:
    clean: List[Dict] = []
    seen = set()
    for row in bars:
        date = str(row.get("date") or row.get("priceDate") or "")[:10]
        try:
            close = float(row.get("close") or row.get("adjClose") or 0)
            datetime.strptime(date, "%Y-%m-%d")
        except (TypeError, ValueError):
            continue
        if not math.isfinite(close) or close <= 0 or date in seen:
            continue
        seen.add(date)
        clean.append({"date": date, "close": close})
    clean.sort(key=lambda row: row["date"])
    if len(clean) < 60:
        raise ValueError("Minimal 60 close price OHLCV yang valid diperlukan.")
    return clean


def feature_rows(bars: Sequence[Dict]) -> List[List[float]]:
    closes = [float(row["close"]) for row in bars]
    rows = []
    for i, close in enumerate(closes):
        if i == 0:
            rows.append([0.0, 0.0, 0.0, 0.0, 0.0])
            continue
        returns = [closes[j] / closes[j - 1] - 1.0 for j in range(max(1, i - 19), i + 1)]
        sma5 = statistics.fmean(closes[max(0, i - 4):i + 1])
        sma20 = statistics.fmean(closes[max(0, i - 19):i + 1])
        momentum10 = close / closes[max(0, i - 10)] - 1.0
        rows.append([
            close / closes[i - 1] - 1.0,
            math.log(close / sma5),
            math.log(close / sma20),
            momentum10,
            statistics.pstdev(returns) if len(returns) > 1 else 0.0,
        ])
    return rows


def fit_standard_scaler(rows: Sequence[Sequence[float]]) -> Tuple[List[float], List[float]]:
    if not rows:
        raise ValueError("Train-only scaler membutuhkan sampel.")
    columns = list(zip(*rows))
    means = [statistics.fmean(col) for col in columns]
    scales = [statistics.pstdev(col) or 1.0 for col in columns]
    return means, scales


def scale_rows(rows: Sequence[Sequence[float]], means: Sequence[float], scales: Sequence[float]) -> List[List[float]]:
    return [[(float(value) - means[j]) / scales[j] for j, value in enumerate(row)] for row in rows]


def direct_horizons(closes: Sequence[float], horizon: int) -> List[float]:
    return [closes[i + horizon] if i + horizon < len(closes) else 0.0 for i in range(len(closes))]


def residual_quantiles(residuals: Sequence[float]) -> Tuple[float, float, float]:
    if not residuals:
        raise ValueError("Residual temporal validation tidak tersedia.")
    ordered = sorted(residuals)
    return (
        ordered[max(0, int(len(ordered) * 0.10))],
        ordered[max(0, int(len(ordered) * 0.50))],
        ordered[min(len(ordered) - 1, int(len(ordered) * 0.90))],
    )


def walk_forward_split(n: int, folds: int = 3, min_test_size: int = 10) -> List[Tuple[int, int]]:
    if folds < 2 or min_test_size < 1:
        raise ValueError("Walk-forward memerlukan minimal dua fold.")
    initial = max(int(n * 0.60), 40)
    available = n - initial
    test_size = available // folds
    if test_size < min_test_size:
        raise ValueError("Data tidak cukup untuk walk-forward per horizon.")
    windows = []
    train_end = initial
    for fold in range(folds):
        test_end = n if fold == folds - 1 else train_end + test_size
        windows.append((train_end, test_end))
        train_end = test_end
    return windows


class _DirectLSTM:
    """Small deterministic LSTM with BPTT and Adam; no hidden external runtime."""

    GATES = ("input", "forget", "candidate", "output")

    def __init__(self, input_size: int, output_size: int, hidden_size: int = 1):
        self.input_size = input_size
        self.output_size = output_size
        self.hidden_size = hidden_size
        self.params: List[float] = []
        self.gate_offsets = []
        for gate_index, _ in enumerate(self.GATES):
            offset = len(self.params)
            self.gate_offsets.append(offset)
            sign = -1.0 if gate_index == 2 else 1.0
            for j in range(input_size):
                self.params.append(sign * (((j + 1) * (gate_index + 2) % 7) - 3) * 0.012)
            self.params.append(0.08 if gate_index == 1 else 0.01 * (gate_index - 1))
            self.params.append(1.0 if gate_index == 1 else 0.0)
        self.output_offset = len(self.params)
        for output in range(output_size):
            for hidden in range(hidden_size):
                self.params.append((((output + 1) * (hidden + 3) % 11) - 5) * 0.015)
            self.params.append(0.0)

    @staticmethod
    def _sigmoid(value: float) -> float:
        value = max(-40.0, min(40.0, value))
        return 1.0 / (1.0 + math.exp(-value))

    def _forward(self, sequence: Sequence[Sequence[float]]):
        h = 0.0
        c = 0.0
        cache = []
        for x in sequence:
            h_prev, c_prev = h, c
            gates = []
            for index, gate in enumerate(self.GATES):
                offset = self.gate_offsets[index]
                activation = sum(self.params[offset + j] * x[j] for j in range(self.input_size))
                activation += self.params[offset + self.input_size] * h_prev
                activation += self.params[offset + self.input_size + 1]
                gates.append(math.tanh(activation) if gate == "candidate" else self._sigmoid(activation))
            input_gate, forget_gate, candidate, output_gate = gates
            c = forget_gate * c_prev + input_gate * candidate
            tanh_c = math.tanh(c)
            h = output_gate * tanh_c
            cache.append((list(x), h_prev, c_prev, input_gate, forget_gate, candidate, output_gate, c, tanh_c, h))
        outputs = []
        for output in range(self.output_size):
            offset = self.output_offset + output * (self.hidden_size + 1)
            outputs.append(self.params[offset] * h + self.params[offset + 1])
        return outputs, cache

    def predict(self, sequences: Sequence[Sequence[Sequence[float]]]) -> List[List[float]]:
        return [self._forward(sequence)[0] for sequence in sequences]

    def fit(
        self,
        sequences: Sequence[Sequence[Sequence[float]]],
        targets: Sequence[Sequence[float]],
        epochs: int,
        learning_rate: float = 0.008,
    ):
        if len(sequences) != len(targets) or not sequences:
            raise ValueError("LSTM membutuhkan sampel train yang seimbang.")
        first_moment = [0.0] * len(self.params)
        second_moment = [0.0] * len(self.params)
        step = 0
        beta1, beta2 = 0.9, 0.999
        for _ in range(epochs):
            for sequence, target in zip(sequences, targets):
                prediction, cache = self._forward(sequence)
                gradient = [0.0] * len(self.params)
                dh_next = 0.0
                dc_next = 0.0
                last_hidden = cache[-1][-1]
                dy = [prediction[i] - target[i] for i in range(self.output_size)]
                for output, error in enumerate(dy):
                    offset = self.output_offset + output * (self.hidden_size + 1)
                    gradient[offset] += error * last_hidden
                    gradient[offset + 1] += error
                    dh_next += error * self.params[offset]

                for item in reversed(cache):
                    x, h_prev, c_prev, input_gate, forget_gate, candidate, output_gate, c, tanh_c, _ = item
                    d_output = dh_next * tanh_c
                    dc = dc_next + dh_next * output_gate * (1.0 - tanh_c * tanh_c)
                    d_forget = dc * c_prev
                    dc_prev = dc * forget_gate
                    d_input = dc * candidate
                    d_candidate = dc * input_gate
                    preactivation_grads = (
                        d_input * input_gate * (1.0 - input_gate),
                        d_forget * forget_gate * (1.0 - forget_gate),
                        d_candidate * (1.0 - candidate * candidate),
                        d_output * output_gate * (1.0 - output_gate),
                    )
                    dh_prev = 0.0
                    for gate_index, d_activation in enumerate(preactivation_grads):
                        offset = self.gate_offsets[gate_index]
                        for j in range(self.input_size):
                            gradient[offset + j] += d_activation * x[j]
                        gradient[offset + self.input_size] += d_activation * h_prev
                        gradient[offset + self.input_size + 1] += d_activation
                        dh_prev += self.params[offset + self.input_size] * d_activation
                    dh_next, dc_next = dh_prev, dc_prev

                norm = math.sqrt(sum(g * g for g in gradient))
                if norm > 5.0:
                    gradient = [g * 5.0 / norm for g in gradient]
                step += 1
                for i, grad in enumerate(gradient):
                    first_moment[i] = beta1 * first_moment[i] + (1.0 - beta1) * grad
                    second_moment[i] = beta2 * second_moment[i] + (1.0 - beta2) * grad * grad
                    m_hat = first_moment[i] / (1.0 - beta1 ** step)
                    v_hat = second_moment[i] / (1.0 - beta2 ** step)
                    self.params[i] -= learning_rate * m_hat / (math.sqrt(v_hat) + 1e-8)


def _samples(
    scaled_features: Sequence[Sequence[float]],
    closes: Sequence[float],
    lookback: int,
    horizons: Sequence[int],
    first_origin: int,
    last_target_exclusive: int,
):
    sequences, targets, origins = [], [], []
    for origin in range(max(lookback - 1, first_origin), len(closes)):
        if origin + max(horizons) >= last_target_exclusive:
            break
        sequences.append(scaled_features[origin - lookback + 1:origin + 1])
        targets.append([closes[origin + horizon] for horizon in horizons])
        origins.append(origin)
    return sequences, targets, origins


def _scaler_target(targets: Sequence[Sequence[float]]) -> Tuple[float, float]:
    flattened = [value for row in targets for value in row]
    if not flattened:
        raise ValueError("Tidak ada target di dalam batas temporal train.")
    return statistics.fmean(flattened), statistics.pstdev(flattened) or 1.0


def _scale_targets(targets: Sequence[Sequence[float]], mean: float, scale: float):
    return [[(value - mean) / scale for value in row] for row in targets]


def _inverse_targets(predictions: Sequence[Sequence[float]], mean: float, scale: float):
    return [[value * scale + mean for value in row] for row in predictions]


def _metrics(actual: Sequence[float], predicted: Sequence[float]) -> Dict[str, float]:
    if len(actual) != len(predicted) or not actual:
        return {"mae": 0.0, "rmse": 0.0, "mapePct": 0.0, "observations": 0}
    errors = [float(p) - float(a) for a, p in zip(actual, predicted)]
    return {
        "mae": statistics.fmean(abs(error) for error in errors),
        "rmse": math.sqrt(statistics.fmean(error * error for error in errors)),
        "mapePct": statistics.fmean(abs(error / a) for error, a in zip(errors, actual) if a != 0) * 100.0,
        "observations": len(errors),
    }


def _fit_model(
    scaled_features: Sequence[Sequence[float]],
    closes: Sequence[float],
    lookback: int,
    horizons: Sequence[int],
    train_end: int,
    epochs: int,
):
    sequences, targets, _ = _samples(scaled_features, closes, lookback, horizons, lookback - 1, train_end)
    if len(sequences) < 20:
        raise ValueError("Minimal 20 sequence train samples diperlukan untuk LSTM.")
    target_mean, target_scale = _scaler_target(targets)
    model = _DirectLSTM(len(scaled_features[0]), len(horizons))
    model.fit(sequences, _scale_targets(targets, target_mean, target_scale), epochs)
    return model, target_mean, target_scale


def _evaluate_model(
    model: _DirectLSTM,
    target_mean: float,
    target_scale: float,
    scaled_features: Sequence[Sequence[float]],
    closes: Sequence[float],
    lookback: int,
    horizons: Sequence[int],
    first_origin: int,
    target_end: int,
):
    sequences, targets, origins = _samples(
        scaled_features, closes, lookback, horizons, first_origin, target_end
    )
    predictions = _inverse_targets(model.predict(sequences), target_mean, target_scale) if sequences else []
    return origins, targets, predictions


def _benchmark_prediction(closes: Sequence[float], origin: int, horizon: int, window: int = 20) -> Dict[str, float]:
    last = closes[origin]
    start = max(0, origin - window + 1)
    returns = [closes[i] / closes[i - 1] - 1.0 for i in range(max(1, start), origin + 1)]
    mean_return = statistics.fmean(returns) if returns else 0.0
    return {
        "NAIVE": last,
        "DRIFT": last * ((1.0 + mean_return) ** horizon),
        "MOVING_AVERAGE": statistics.fmean(closes[max(0, origin - window + 1):origin + 1]),
    }


def run_stock_forecast(payload: Dict) -> Dict:
    bars = normalize_and_validate_bars(payload.get("bars") or [])
    raw_horizons = payload.get("horizons", [1, 5, 10, 20])
    if not isinstance(raw_horizons, list) or not raw_horizons or len(raw_horizons) > 8:
        raise ValueError("Horizon harus berupa integer positif, maksimal 60 hari.")
    if any(
        isinstance(value, bool) or not isinstance(value, int) or value < 1 or value > 60
        for value in raw_horizons
    ):
        raise ValueError("Horizon harus berupa integer positif, maksimal 60 hari.")
    horizons = sorted(set(raw_horizons))
    symbol = str(payload.get("symbol") or "UNKNOWN").strip().upper()
    closes = [float(row["close"]) for row in bars]
    train_end, validation_end = chronological_split(len(bars))
    lookback = max(5, min(60, int(payload.get("lookback") or 20)))
    max_horizon = max(horizons)
    epochs = int(payload.get("epochs") or 25)
    if epochs < 1 or epochs > 100:
        raise ValueError("Jumlah epoch harus antara 1 dan 100.")
    features = feature_rows(bars)
    train_means, train_scales = fit_standard_scaler(features[:train_end])
    train_scaled = scale_rows(features, train_means, train_scales)

    if train_end - lookback - max_horizon < 20:
        raise ValueError("Data train terlalu pendek untuk lookback dan horizon yang dipilih.")
    if validation_end - train_end < max_horizon + 1:
        raise ValueError("Validation split terlalu pendek untuk horizon yang dipilih.")
    if len(bars) - validation_end < max_horizon + 1:
        raise ValueError("Holdout split terlalu pendek untuk horizon yang dipilih.")

    validation_model, validation_y_mean, validation_y_scale = _fit_model(
        train_scaled, closes, lookback, horizons, train_end, epochs
    )
    _, validation_targets, validation_predictions = _evaluate_model(
        validation_model, validation_y_mean, validation_y_scale,
        train_scaled, closes, lookback, horizons, train_end - 1, validation_end,
    )
    if len(validation_targets) < 5:
        raise ValueError("Validation temporal memerlukan minimal lima sequence.")
    residuals_by_horizon = {
        horizon: [
            actual[column] - predicted[column]
            for actual, predicted in zip(validation_targets, validation_predictions)
        ]
        for column, horizon in enumerate(horizons)
    }

    holdout_means, holdout_scales = fit_standard_scaler(features[:validation_end])
    holdout_scaled = scale_rows(features, holdout_means, holdout_scales)
    holdout_model, holdout_y_mean, holdout_y_scale = _fit_model(
        holdout_scaled, closes, lookback, horizons, validation_end, epochs
    )
    holdout_origins, holdout_targets, holdout_predictions = _evaluate_model(
        holdout_model, holdout_y_mean, holdout_y_scale,
        holdout_scaled, closes, lookback, horizons, validation_end - 1, len(bars),
    )
    if len(holdout_targets) < 5:
        raise ValueError("Holdout temporal memerlukan minimal lima sequence.")

    final_means, final_scales = fit_standard_scaler(features)
    final_scaled = scale_rows(features, final_means, final_scales)
    final_model, final_y_mean, final_y_scale = _fit_model(
        final_scaled, closes, lookback, horizons, len(bars), epochs
    )
    final_sequence = [final_scaled[-lookback:]]
    final_predictions = _inverse_targets(final_model.predict(final_sequence), final_y_mean, final_y_scale)[0]

    forecast_rows = []
    evaluation_metrics = []
    benchmark_metrics = {}
    for column, horizon in enumerate(horizons):
        p10, p50, p90 = residual_quantiles(residuals_by_horizon[horizon])
        point = max(0.01, final_predictions[column])
        forecast_rows.append({
            "horizonDays": horizon,
            "forecast": point,
            "lowerP10": max(0.01, point + p10),
            "medianP50": point + p50,
            "upperP90": point + p90,
        })
        actual = [row[column] for row in holdout_targets]
        predicted = [row[column] for row in holdout_predictions]
        evaluation_metrics.append({
            "horizonDays": horizon,
            "lstm": _metrics(actual, predicted),
        })
        for name in ("NAIVE", "DRIFT", "MOVING_AVERAGE"):
            benchmark_values = [
                _benchmark_prediction(closes, origin, horizon)[name]
                for origin in holdout_origins
            ]
            benchmark_metrics.setdefault(name, []).append({
                "horizonDays": horizon,
                **_metrics(actual, benchmark_values),
            })

    wf_min_test = max_horizon + 5
    folds = []
    for fold_index, (fold_train_end, fold_test_end) in enumerate(
        walk_forward_split(len(bars), folds=3, min_test_size=wf_min_test), start=1
    ):
        fold_means, fold_scales = fit_standard_scaler(features[:fold_train_end])
        fold_scaled = scale_rows(features, fold_means, fold_scales)
        fold_model, fold_y_mean, fold_y_scale = _fit_model(
            fold_scaled, closes, lookback, horizons, fold_train_end, min(epochs, 10)
        )
        origins, actuals, predictions = _evaluate_model(
            fold_model, fold_y_mean, fold_y_scale, fold_scaled, closes,
            lookback, horizons, fold_train_end - 1, fold_test_end,
        )
        per_horizon = []
        for column, horizon in enumerate(horizons):
            per_horizon.append({
                "horizonDays": horizon,
                **_metrics([row[column] for row in actuals], [row[column] for row in predictions]),
            })
        folds.append({
            "fold": fold_index,
            "trainEnd": bars[fold_train_end - 1]["date"],
            "testEnd": bars[fold_test_end - 1]["date"],
            "trainBars": fold_train_end,
            "testBars": len(origins),
            "metrics": per_horizon,
        })

    return {
        "symbol": symbol,
        "model": "DIRECT_MULTI_HORIZON_LSTM",
        "lookback": lookback,
        "horizons": forecast_rows,
        "benchmarks": benchmark_metrics,
        "evaluation": evaluation_metrics,
        "chronologicalSplit": {
            "train": {"end": bars[train_end - 1]["date"], "bars": train_end},
            "validation": {"end": bars[validation_end - 1]["date"], "bars": validation_end - train_end},
            "holdout": {"end": bars[-1]["date"], "bars": len(bars) - validation_end},
        },
        "walkForward": folds,
        "modelArtifact": {
            "format": "WEALTHRIO_DIRECT_LSTM_V1",
            "inputSize": len(features[0]),
            "lookback": lookback,
            "horizons": horizons,
            "featureMeans": final_means,
            "featureScales": final_scales,
            "targetMean": final_y_mean,
            "targetScale": final_y_scale,
            "weights": final_model.params,
            "trainedThrough": bars[-1]["date"],
        },
        "scenarios": {
            "bearish": [row["lowerP10"] for row in forecast_rows],
            "base": [row["medianP50"] for row in forecast_rows],
            "bullish": [row["upperP90"] for row in forecast_rows],
        },
        "dataQuality": {
            "bars": len(bars),
            "from": bars[0]["date"],
            "to": bars[-1]["date"],
            "duplicatesRemoved": max(0, len(payload.get("bars") or []) - len(bars)),
        },
        "governance": {
            "scaling": "FIT_ON_TRAIN_SEGMENT_ONLY_PER_FIT",
            "features": "PAST_ONLY_RETURNS_SMA_MOMENTUM_VOLATILITY",
            "futureLeakage": False,
            "shuffle": False,
            "walkForwardRefit": True,
            "intervalCalibration": "CHRONOLOGICAL_VALIDATION_RESIDUALS",
        },
        "generatedAt": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
    }
