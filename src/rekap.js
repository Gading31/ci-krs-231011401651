// Laporan rekap peminat mata kuliah untuk BAAK.
// Data simulasi 50.000 mahasiswa angkatan lain, dibuat tetap (deterministik).
function buatDataSimulasi(jumlah = 50000) {
  const kode = ['TI701', 'TI702', 'TI703', 'TI704', 'TI705', 'TI706', 'TI707', 'TI708'];
  let acak = 12345;
  const berikut = () => (acak = (acak * 1664525 + 1013904223) % 4294967296);
  const data = [];
  for (let i = 0; i < jumlah; i++) {
    const pilihan = kode.filter(() => (berikut() >>> 16) % 4 !== 0); // tiap MK diambil dengan peluang 3/4
    data.push({ nim: String(231011400000 + i), mataKuliah: pilihan });
  }
  return data;
}

function rekapPeminat(dataKrs, daftarMk) {
  const peminat = new Map(daftarMk.map((mk) => [mk.kode, { jumlah: 0, barisTerakhir: -1 }]));
  for (let baris = 0; baris < dataKrs.length; baris++) {
    for (const kode of dataKrs[baris].mataKuliah) {
      const hitungan = peminat.get(kode);
      // Duplikat kode dalam satu KRS tetap mewakili satu peminat.
      if (hitungan && hitungan.barisTerakhir !== baris) {
        hitungan.jumlah++;
        hitungan.barisTerakhir = baris;
      }
    }
  }
  return daftarMk.map((mk) => ({
    kode: mk.kode, nama: mk.nama, peminat: peminat.get(mk.kode).jumlah,
  }));
}

module.exports = { buatDataSimulasi, rekapPeminat };
