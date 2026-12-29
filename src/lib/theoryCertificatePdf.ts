import { loadJsPdf } from './pdfLoader.ts';
import type { TheoryCertificateRecord } from './theoryLearningPaths.ts';

export async function exportTheoryCertificatePdf(cert: TheoryCertificateRecord): Promise<void> {
  const { jsPDF } = await loadJsPdf();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const w = 297;
  const h = 210;

  // Warm parchment background
  doc.setFillColor(250, 247, 241);
  doc.rect(0, 0, w, h, 'F');

  // Outer obsidian border & inner bronze hairline frame
  doc.setDrawColor(23, 25, 29);
  doc.setLineWidth(1.2);
  doc.rect(12, 12, w - 24, h - 24, 'S');
  doc.setDrawColor(138, 101, 38);
  doc.setLineWidth(0.5);
  doc.rect(16, 16, w - 32, h - 32, 'S');

  // Top header kicker
  doc.setTextColor(138, 101, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text('WEALTHRIO  ·  PERPUSTAKAAN TEORI INVESTASI', w / 2, 36, { align: 'center' });

  // Main Certificate Title
  doc.setTextColor(23, 25, 29);
  doc.setFont('times', 'bold');
  doc.setFontSize(34);
  doc.text('Sertifikat Progres Belajar', w / 2, 57, { align: 'center' });

  // Thin ornamental divider
  doc.setDrawColor(138, 101, 38);
  doc.setLineWidth(0.6);
  doc.line(w / 2 - 42, 65, w / 2 + 42, 65);

  doc.setTextColor(90, 94, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  doc.text('Dengan ini menerangkan bahwa', w / 2, 80, { align: 'center' });

  // Learner Name
  doc.setTextColor(23, 25, 29);
  doc.setFont('times', 'bold');
  doc.setFontSize(26);
  doc.text(cert.learnerName.trim() || 'Pembelajar WealthRio', w / 2, 95, { align: 'center' });

  doc.setDrawColor(203, 191, 169);
  doc.setLineWidth(0.4);
  doc.line(w / 2 - 68, 101, w / 2 + 68, 101);

  // Description & Scope Title
  doc.setTextColor(90, 94, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(12);
  const scopeLabel =
    cert.scopeType === 'path'
      ? 'telah menyelesaikan evaluasi progres pada jalur belajar:'
      : cert.scopeType === 'domain'
        ? 'telah menyelesaikan evaluasi progres pada bidang ilmu:'
        : 'telah menyelesaikan evaluasi progres umum pada:';
  doc.text(scopeLabel, w / 2, 114, { align: 'center' });

  doc.setTextColor(138, 101, 38);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  const wrappedTitle = doc.splitTextToSize(cert.scopeTitle, w - 80);
  doc.text(wrappedTitle, w / 2, 126, { align: 'center' });

  // Score Summary Strip
  const scoreY = 148;
  doc.setFillColor(241, 237, 227);
  doc.roundedRect(w / 2 - 78, scoreY - 10, 156, 22, 2, 2, 'F');
  doc.setDrawColor(203, 191, 169);
  doc.setLineWidth(0.3);
  doc.roundedRect(w / 2 - 78, scoreY - 10, 156, 22, 2, 2, 'S');

  doc.setTextColor(23, 25, 29);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(`Skor Akhir: ${cert.scorePct}%`, w / 2 - 38, scoreY + 2.5, { align: 'center' });

  doc.setDrawColor(203, 191, 169);
  doc.line(w / 2, scoreY - 5, w / 2, scoreY + 7);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(11.5);
  doc.text(
    `Benar ${cert.correctCount} dari ${cert.totalQuestions} soal`,
    w / 2 + 38,
    scoreY + 2.5,
    { align: 'center' }
  );

  // Footer Metadata
  const issuedDate = new Date(cert.issuedAtIso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  doc.setTextColor(90, 94, 102);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text(`Diterbitkan pada ${issuedDate}`, 28, h - 31);
  doc.text(`Kode Sertifikat: ${cert.certificateCode}`, w - 28, h - 31, { align: 'right' });

  doc.setFontSize(8.5);
  doc.text(
    'Catatan: Dokumen ini adalah sertifikat progres belajar mandiri di aplikasi WealthRio dan bukan lisensi profesi pasar modal.',
    w / 2,
    h - 22,
    { align: 'center' }
  );

  const safeCode = cert.certificateCode.replace(/[^A-Z0-9-]/g, '');
  doc.save(`WealthRio_Sertifikat_${safeCode}.pdf`);
}
