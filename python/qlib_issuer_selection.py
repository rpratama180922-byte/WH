from typing import List, Tuple

MAX_SELECTED_ISSUERS = 50


def select_instrument_rows(
    instrument_lines: List[List[str]], selected_symbols: List[str]
) -> Tuple[List[List[str]], List[str]]:
    available = {parts[0].upper(): parts for parts in instrument_lines if len(parts) >= 3}
    symbols = [
        str(symbol).strip().upper()[:-3]
        if str(symbol).strip().upper().endswith(".JK")
        else str(symbol).strip().upper()
        for symbol in selected_symbols
    ]
    if not symbols:
        raise ValueError("Pilih setidaknya satu emiten.")
    if len(symbols) > MAX_SELECTED_ISSUERS:
        raise ValueError(f"Pilihan emiten dibatasi maksimal {MAX_SELECTED_ISSUERS}.")
    if len(set(symbols)) != len(symbols):
        raise ValueError("Emiten pilihan tidak boleh duplikat.")
    missing = [symbol for symbol in symbols if symbol not in available]
    if missing:
        raise ValueError(f"Emiten pilihan tidak tersedia di database biner Qlib: {', '.join(missing)}.")
    return [available[symbol] for symbol in symbols], symbols
