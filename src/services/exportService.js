// src/services/exportService.js — generator Excel multi-sheet (xlsx-js-style)
// Blueprint 3.5: satu file .xlsx berisi 3 sheet: Rundown, Presensi, Keuangan.
// Library dimuat dari CDN di index.html (global `XLSX`).
import { fmtDT, fmtDur, toTime, totalDurationMs } from '../helpers';

const EXCEL_EPOCH = 25569;

/** "YYYY-MM-DDTHH:MM" → serial datetime Excel (jam lokal, tanpa timezone). */
export function toExcelSerial(value) {
  if (!value) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})/.exec(String(value));
  if (!m) return null;
  const utc = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]);
  if (isNaN(utc)) return null;
  return utc / 86400000 + EXCEL_EPOCH;
}

/** Nama kolom Excel: 1 → A, 27 → AA. */
function colName(n) {
  let s = '';
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function getXlsx() {
  if (typeof XLSX !== 'undefined' && XLSX) return XLSX; // global dari CDN
  if (typeof globalThis !== 'undefined' && globalThis.XLSX) return globalThis.XLSX;
  return null;
}

/* ---------- gaya sel ---------- */
const XL_BORDER = {
  top: { style: 'thin', color: { rgb: 'CBD5E1' } },
  bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
  left: { style: 'thin', color: { rgb: 'CBD5E1' } },
  right: { style: 'thin', color: { rgb: 'CBD5E1' } },
};

const titleStyle = () => ({
  font: { name: 'Calibri', sz: 15, bold: true, color: { rgb: '1D4ED8' } },
  alignment: { vertical: 'center', horizontal: 'left' },
});

const metaStyle = () => ({
  font: { name: 'Calibri', sz: 10, color: { rgb: '475569' } },
  alignment: { vertical: 'center', horizontal: 'left' },
});

const headerStyle = () => ({
  font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: 'FFFFFF' } },
  fill: { patternType: 'solid', fgColor: { rgb: '2563EB' }, bgColor: { rgb: '2563EB' } },
  border: {
    top: { style: 'thin', color: { rgb: '1D4ED8' } },
    bottom: { style: 'thin', color: { rgb: '1D4ED8' } },
    left: { style: 'thin', color: { rgb: '1D4ED8' } },
    right: { style: 'thin', color: { rgb: '1D4ED8' } },
  },
  alignment: { vertical: 'center', horizontal: 'center', wrapText: true },
});

const dataStyle = (band, center) => ({
  font: { name: 'Calibri', sz: 10.5, color: { rgb: '0F172A' } },
  fill: {
    patternType: 'solid',
    fgColor: { rgb: band ? 'F1F5F9' : 'FFFFFF' },
    bgColor: { rgb: band ? 'F1F5F9' : 'FFFFFF' },
  },
  border: XL_BORDER,
  alignment: { vertical: 'center', horizontal: center ? 'center' : 'left', wrapText: !center },
});

const totalStyle = () => ({
  font: { name: 'Calibri', sz: 11, bold: true, color: { rgb: '1E3A8A' } },
  fill: { patternType: 'solid', fgColor: { rgb: 'DBEAFE' }, bgColor: { rgb: 'DBEAFE' } },
  border: XL_BORDER,
  alignment: { vertical: 'center', horizontal: 'right' },
});

/**
 * Bangun satu worksheet: 3 baris judul/meta, header tabel di baris 5,
 * data mulai baris 6, zebra + autofilter + lebar kolom.
 */
function buildSheet(XLSX, { title, meta = [], headers, rows, widths = [], centerCols = [], dateCols = [], currencyCols = [], boldLastRow = false }) {
  const SHIFT = 4;
  const HEADER_ROW = SHIFT + 1;
  const FIRST = HEADER_ROW + 1;
  const LAST = HEADER_ROW + rows.length;
  const lastCol = colName(headers.length);

  const aoa = [[title], [meta[0] || ''], [meta[1] || ''], [], headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!ref'] = `A1:${lastCol}${Math.max(LAST, HEADER_ROW)}`;
  if (widths.length) ws['!cols'] = widths.map((wch) => ({ wch }));
  ws['!rows'] = [{ hpx: 28 }, { hpx: 16 }, { hpx: 16 }, { hpx: 8 }, { hpx: 24 }];
  ws['!merges'] = [0, 1, 2].map((r) => ({ s: { r, c: 0 }, e: { r, c: Math.max(0, headers.length - 1) } }));
  if (rows.length) ws['!autofilter'] = { ref: `A${HEADER_ROW}:${lastCol}${LAST}` };

  ws.A1 = { ...(ws.A1 || { t: 's' }), t: 's', v: title, s: titleStyle() };
  if (meta[0]) ws.A2 = { t: 's', v: meta[0], s: metaStyle() };
  if (meta[1]) ws.A3 = { t: 's', v: meta[1], s: metaStyle() };

  headers.forEach((_, i) => {
    const addr = colName(i + 1) + HEADER_ROW;
    if (ws[addr]) ws[addr].s = headerStyle();
  });

  rows.forEach((row, i) => {
    const band = i % 2 === 1;
    const isTotal = boldLastRow && i === rows.length - 1;
    row.forEach((_, c) => {
      const addr = colName(c + 1) + (FIRST + i);
      const cell = ws[addr];
      if (!cell) return;
      cell.s = isTotal ? totalStyle() : dataStyle(band, centerCols.includes(c));
      if (dateCols.includes(c)) cell.z = 'yyyy-mm-dd hh:mm';
      if (currencyCols.includes(c)) cell.z = '"Rp"#,##0';
    });
  });

  return ws;
}

/**
 * Ekspor paket kegiatan ke Excel 3 sheet.
 * @returns {boolean} true bila berhasil (false bila library CDN belum termuat)
 */
export function exportEventWorkbook({ event, items = [], attendances = [], budgets = [] }) {
  const XLSX = getXlsx();
  if (!XLSX) return false;

  const wb = XLSX.utils.book_new();
  const evName = (event && event.nama) || 'Tanpa Nama';
  const evMeta = `Tanggal: ${(event && event.tanggal) || '—'}   ·   Lokasi: ${(event && event.lokasi) || '—'}   ·   Jam buka: ${(event && event.jamBuka) || '—'}`;
  const totalMin = Math.round(totalDurationMs(items) / 60000);

  /* ---------- Sheet 1: Rundown ---------- */
  const rundownRows = items.map((it, i) => {
    const s = toTime(it.mulai);
    const e = toTime(it.selesai);
    const dur = s !== null && e !== null && e > s ? Math.round((e - s) / 60000) : '';
    return [
      i + 1,
      it.judul || '',
      toExcelSerial(it.mulai),
      toExcelSerial(it.selesai),
      dur,
      it.picName || '',
      it.kebutuhanLogistik || '',
      it.deskripsi || '',
    ];
  });
  const wsRundown = buildSheet(XLSX, {
    title: `RUNDOWN AGENDA — ${evName}`,
    meta: [evMeta, `${items.length} item   ·   total durasi ${fmtDur(totalMin)}   ·   dibuat otomatis oleh Agenda Acara`],
    headers: ['No', 'Judul', 'Mulai', 'Selesai', 'Durasi (menit)', 'PIC', 'Logistik', 'Deskripsi'],
    rows: rundownRows,
    widths: [5, 30, 18, 18, 13, 20, 24, 42],
    centerCols: [0, 2, 3, 4],
    dateCols: [2, 3],
  });

  /* ---------- Sheet 2: Presensi ---------- */
  const attendanceRows = attendances.map((a, i) => [
    i + 1,
    a.namaPeserta || '',
    a.instansiAtauJabatan || '',
    a.waktuAbsen ? fmtDT(toTime(a.waktuAbsen)) : '',
    a.metode === 'kiosk' ? 'Kiosk' : 'Manual',
    a.signatureMediaId ? 'Bertanda tangan' : '—',
  ]);
  const wsPresensi = buildSheet(XLSX, {
    title: `DAFTAR HADIR — ${evName}`,
    meta: [evMeta, `${attendances.length} peserta tercatat   ·   dibuat otomatis oleh Agenda Acara`],
    headers: ['No', 'Nama Peserta', 'Instansi / Jabatan', 'Waktu Absen', 'Metode', 'Tanda Tangan'],
    rows: attendanceRows,
    widths: [5, 30, 28, 20, 12, 18],
    centerCols: [0, 3, 4, 5],
  });

  /* ---------- Sheet 3: Keuangan ---------- */
  let sumRencana = 0;
  let sumRealisasi = 0;
  const budgetRows = budgets.map((b, i) => {
    const jumlahRencana = (Number(b.volRencana) || 0) * (Number(b.hargaRencana) || 0);
    const jumlahRealisasi = (Number(b.volRealisasi) || 0) * (Number(b.hargaRealisasi) || 0);
    sumRencana += jumlahRencana;
    sumRealisasi += jumlahRealisasi;
    return [
      i + 1,
      b.kategori || '',
      b.uraianItem || '',
      b.satuan || '',
      Number(b.volRencana) || 0,
      Number(b.hargaRencana) || 0,
      jumlahRencana,
      Number(b.volRealisasi) || 0,
      Number(b.hargaRealisasi) || 0,
      jumlahRealisasi,
      jumlahRealisasi - jumlahRencana,
      b.nomorKuitansi || '',
      b.tanggalTransaksi || '',
    ];
  });
  budgetRows.push(['', 'TOTAL', '', '', '', '', sumRencana, '', '', sumRealisasi, sumRealisasi - sumRencana, '', '']);
  const wsKeuangan = buildSheet(XLSX, {
    title: `RAB & REALISASI SPJ — ${evName}`,
    meta: [evMeta, `Total rencana: Rp ${sumRencana.toLocaleString('id-ID')}   ·   Total realisasi: Rp ${sumRealisasi.toLocaleString('id-ID')}`],
    headers: ['No', 'Kategori', 'Uraian', 'Satuan', 'Vol Rencana', 'Harga Rencana', 'Jumlah Rencana', 'Vol Realisasi', 'Harga Realisasi', 'Jumlah Realisasi', 'Selisih', 'No Kuitansi', 'Tanggal'],
    rows: budgetRows,
    widths: [5, 18, 30, 10, 11, 15, 16, 11, 15, 16, 15, 16, 14],
    centerCols: [0, 3, 4, 7, 12],
    currencyCols: [5, 6, 8, 9, 10],
    boldLastRow: true,
  });

  XLSX.utils.book_append_sheet(wb, wsRundown, 'Rundown');
  XLSX.utils.book_append_sheet(wb, wsPresensi, 'Presensi');
  XLSX.utils.book_append_sheet(wb, wsKeuangan, 'Keuangan');
  XLSX.writeFile(wb, 'laporan-kegiatan.xlsx', { cellStyles: true });
  return true;
}

/**
 * Ekspor rekap lintas kegiatan (menu Laporan & Arsip) ke Excel 2 sheet:
 * Rekap Kegiatan (per kegiatan) + Rekap Bulanan.
 * @returns {boolean} true bila berhasil
 */
export function exportRecapWorkbook({ events = [], items = [], attendances = [], budgets = [], committees = [], periodLabel = 'Semua periode' }) {
  const XLSX = getXlsx();
  if (!XLSX) return false;

  const wb = XLSX.utils.book_new();

  const countBy = (rows, key) =>
    rows.reduce((m, r) => {
      m[r[key]] = (m[r[key]] || 0) + 1;
      return m;
    }, {});

  const itemBy = countBy(items, 'eventId');
  const attBy = countBy(attendances, 'eventId');
  const cmBy = countBy(committees, 'eventId');

  const moneyBy = {};
  for (const b of budgets) {
    const m = moneyBy[b.eventId] || (moneyBy[b.eventId] = { rencana: 0, realisasi: 0 });
    m.rencana += (Number(b.volRencana) || 0) * (Number(b.hargaRencana) || 0);
    m.realisasi += (Number(b.volRealisasi) || 0) * (Number(b.hargaRealisasi) || 0);
  }

  /* ---------- Sheet 1: rekap per kegiatan ---------- */
  let sumItem = 0;
  let sumAtt = 0;
  let sumRencana = 0;
  let sumRealisasi = 0;
  const rows = events.map((ev, i) => {
    const money = moneyBy[ev.id] || { rencana: 0, realisasi: 0 };
    sumItem += itemBy[ev.id] || 0;
    sumAtt += attBy[ev.id] || 0;
    sumRencana += money.rencana;
    sumRealisasi += money.realisasi;
    return [
      i + 1,
      ev.nama || '',
      ev.tanggal || '',
      ev.lokasi || '',
      ev.status || 'draft',
      itemBy[ev.id] || 0,
      attBy[ev.id] || 0,
      cmBy[ev.id] || 0,
      money.rencana,
      money.realisasi,
      money.realisasi - money.rencana,
    ];
  });
  rows.push(['', 'TOTAL', '', '', '', sumItem, sumAtt, '', sumRencana, sumRealisasi, sumRealisasi - sumRencana]);

  const wsRekap = buildSheet(XLSX, {
    title: 'REKAPITULASI KEGIATAN',
    meta: [
      `Periode: ${periodLabel}`,
      `${events.length} kegiatan   ·   ${items.length} item rundown   ·   ${attendances.length} peserta hadir`,
    ],
    headers: ['No', 'Nama Kegiatan', 'Tanggal', 'Lokasi', 'Status', 'Item', 'Hadir', 'Panitia', 'RAB', 'Realisasi', 'Selisih'],
    rows,
    widths: [5, 32, 13, 22, 10, 7, 8, 8, 15, 15, 15],
    centerCols: [0, 2, 4, 5, 6, 7],
    currencyCols: [8, 9, 10],
    boldLastRow: true,
  });

  /* ---------- Sheet 2: rekap bulanan ---------- */
  const monthMap = {};
  for (const ev of events) {
    const key = (ev.tanggal || '').slice(0, 7) || '(tanpa tanggal)';
    const m = monthMap[key] || (monthMap[key] = { count: 0, rencana: 0, realisasi: 0 });
    m.count += 1;
    const money = moneyBy[ev.id] || { rencana: 0, realisasi: 0 };
    m.rencana += money.rencana;
    m.realisasi += money.realisasi;
  }
  const monthRows = Object.keys(monthMap)
    .sort()
    .map((key, i) => [i + 1, key, monthMap[key].count, monthMap[key].rencana, monthMap[key].realisasi, monthMap[key].realisasi - monthMap[key].rencana]);

  const wsBulanan = buildSheet(XLSX, {
    title: 'REKAP BULANAN',
    meta: [`Periode: ${periodLabel}`, 'Ringkasan jumlah kegiatan dan anggaran per bulan'],
    headers: ['No', 'Bulan', 'Jumlah Kegiatan', 'RAB', 'Realisasi', 'Selisih'],
    rows: monthRows,
    widths: [5, 16, 15, 16, 16, 16],
    centerCols: [0, 1, 2],
    currencyCols: [3, 4, 5],
  });

  XLSX.utils.book_append_sheet(wb, wsRekap, 'Rekap Kegiatan');
  XLSX.utils.book_append_sheet(wb, wsBulanan, 'Rekap Bulanan');
  XLSX.writeFile(wb, 'rekap-kegiatan.xlsx', { cellStyles: true });
  return true;
}
