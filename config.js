/**
 * ============================================================
 *  KONFIGURASI GAME: PETUALANGAN SKRIPSI MENUJU SEMPRO
 *  Edisi Spesial untuk Bela Amelia Nuralfiani
 * ============================================================
 *
 *  Cara mengganti FOTO & LAGU:
 *  1. Taruh foto-foto di folder: assets/photos/
 *     - quest1.webp (Quest 1: Cari Judul)
 *     - quest2.webp (Quest 2: Bab 1 - 3)
 *     - quest3.webp (Quest 3: Bimbingan & Revisi)
 *     - quest4.webp (Quest 4: Persiapan H-1)
 *     - quest5.webp (Quest 5: Hari H Sempro)
 *     - final.webp  (Foto Spesial Penutup Selamat Sempro)
 *     (Bisa .jpg / .png / .webp — tinggal sesuaikan nama filenya di bawah!)
 *
 *  2. Taruh lagu di folder: assets/music/
 *     - bgm.mp3     (Lagu latar sepanjang petualangan)
 *     - victory.mp3 (Opsional: lagu saat menang/Selamat Sempro)
 *     Kalau file MP3 belum ada, game otomatis memutar musik retro chiptune bawaan!
 */

window.GAME_CONFIG = {
  // Identitas tokoh utama
  playerName: "Bela",
  fullName: "Bela Amelia Nuralfiani",
  senderName: "Dari aku yang selalu bangga sama kamu 💙",
  gameTitle: "Petualangan Menuju Sempro",
  gameSubtitle: "Kisah Perjuangan Skripsi Bela Amelia Nuralfiani",

  // Pengaturan Lagu (taruh MP3 di folder assets/music/)
  audio: {
    bgmPath: "assets/music/bgm.mp3",
    bgmStartTime: 18, // Mulai di detik ke-18
    victoryPath: "assets/music/victory.mp3",
    victoryStartTime: 160, // Mulai di menit 2:40 (2*60 + 40 = 160 detik)
    bgmVolume: 0.45,
    sfxVolume: 0.55
  },

  // Daftar 5 Quest dari Awal Skripsian sampai Sempro
  quests: [
    {
      id: 1,
      shortName: "Cari Judul",
      title: "Quest 1: Mencari Judul & ACC",
      zoneName: "Taman Kampus Pagi",
      objective: "Kumpulkan Ide Judul & buka Peti Kenangan 1",
      collectibleName: "Ide Judul",
      photo: "assets/photos/quest1.webp",
      photoCaption: "Awal mula perjalanan",
      photoDate: "Babak 1 • Cari Judul",
      message:
        "Inget nggak, Bel, pas awalnya kamu masih mikir keras banget nyari judul yang pas? Dari yang bingung mau angkat topik apa, sampai akhirnya nemu judul yang bikin kamu yakin. Langkah pertama ini udah hebat banget!",
      badgeText: "Judul ACC! 💡",
      placeholderTheme: {
        bg1: "#dbeafe",
        bg2: "#bfdbfe",
        accent: "#2563eb",
        icon: "💡",
        label: "Foto Quest 1: Awal Cari Judul"
      }
    },
    {
      id: 2,
      shortName: "Bab 1-3",
      title: "Quest 2: Berjuang di Bab 1–3",
      zoneName: "Kafe & Perpustakaan Senja",
      objective: "Kumpulkan Kopi & Jurnal, lalu buka Peti Kenangan 2",
      collectibleName: "Kopi & Jurnal",
      photo: "assets/photos/quest2.webp",
      photoCaption: "Pejuang Bab 1 sampai 3",
      photoDate: "Babak 2 • Nulis Proposal",
      message:
        "Begadang cari referensi jurnal, mata udah sepet, ditemenin kopi dan laptop yang nyala terus. Aku lihat sendiri betapa kerasnya usaha kamu nyusun kalimat demi kalimat biar proposalnya rapi. Keren banget, Bela!",
      badgeText: "Draft Beres! ☕",
      placeholderTheme: {
        bg1: "#ffedd5",
        bg2: "#fed7aa",
        accent: "#ea580c",
        icon: "☕",
        label: "Foto Quest 2: Nugas & Bab 1–3"
      }
    },
    {
      id: 3,
      shortName: "Revisi",
      title: "Quest 3: Bimbingan & Badai Revisi",
      zoneName: "Koridor Hujan & Senja",
      objective: "Injak Stempel Revisi jadi ACC & buka Peti Kenangan 3",
      collectibleName: "ACC Dosbing",
      photo: "assets/photos/quest3.webp",
      photoCaption: "Lulus badai revisi",
      photoDate: "Babak 3 • Bimbingan",
      message:
        "Coretan merah, revisi bolak-balik, nungguin balasan dosbing sambil deg-degan... kadang capeknya nggak kebayang. Tapi kamu nggak pernah nyerah, Bela. Satu per satu revisinya kamu taklukin juga!",
      badgeText: "ACC Sempro! ✍️",
      placeholderTheme: {
        bg1: "#ede9fe",
        bg2: "#ddd6fe",
        accent: "#7c3aed",
        icon: "✍️",
        label: "Foto Quest 3: Pejuang Revisi"
      }
    },
    {
      id: 4,
      shortName: "H-1 Sempro",
      title: "Quest 4: Malam Persiapan & Latihan PPT",
      zoneName: "Malam Berbintang",
      objective: "Kumpulkan Slide PPT & buka Peti Kenangan 4",
      collectibleName: "Slide PPT",
      photo: "assets/photos/quest4.webp",
      photoCaption: "Latihan sebelum hari H",
      photoDate: "Babak 4 • H-1 Sidang",
      message:
        "Malam sebelum sempro pasti rasanya campur aduk—deg-degan, overthinking, sambil latihan presentasi berulang kali. Tapi inget ya, kamu yang paling paham sama proposalmu sendiri. Tarik napas, kamu pasti bisa!",
      badgeText: "Siap Presentasi! 🌟",
      placeholderTheme: {
        bg1: "#e0e7ff",
        bg2: "#c7d2fe",
        accent: "#4338ca",
        icon: "🌙",
        label: "Foto Quest 4: Malam Persiapan"
      }
    },
    {
      id: 5,
      shortName: "Hari H Sempro!",
      title: "Quest 5: Panggung Sidang Sempro!",
      zoneName: "Panggung Kemenangan",
      objective: "Lewati Pertanyaan Penguji & sentuh Bendera Sempro!",
      collectibleName: "Bintang Sempro",
      photo: "assets/photos/quest5.webp",
      photoCaption: "Hari yang ditunggu-tunggu!",
      photoDate: "Babak 5 • Sempro Day 🎓",
      message:
        "Dan akhirnya kamu berdiri di sini, Bela Amelia Nuralfiani! Semua lelah, begadang, air mata, dan revisi terbayar lunas. Kamu melewati panggung sempro dengan luar biasa!",
      badgeText: "LULUS SEMPRO! 🎓",
      placeholderTheme: {
        bg1: "#fef3c7",
        bg2: "#fde68a",
        accent: "#d97706",
        icon: "🎓",
        label: "Foto Quest 5: Hari H Sempro!"
      }
    }
  ],

  // Kalimat & Pesan Akhir "Selamat Sempro!"
  ending: {
    headline: "Untukmu yang Sedang Bertarung",
    subheadline: "Selamat Sempro, Bela Amelia Nuralfiani — kamu sudah berjuang luar biasa. 💙",
    finalPhoto: "assets/photos/final.webp",
    finalPhotoCaption: "Bela Amelia Nuralfiani • Pejuang Sempro Terbaik 💙",
    letter: [
      "Sayang,\naku tahu akhir-akhir ini\ndunia sedang tidak ramah padamu.",
      "Di atas mejamu,\ntumpukan revisi dan lembar skripsi\nseakan tak pernah punya ujung.\nDi dalam kepalamu,\nhitung-hitungan tentang hari esok\ndan kerasnya hidup tak pernah memberi jeda.",
      "Sementara di tempat\nyang seharusnya paling tenang—rumahmu—\nsuara-suara pertengkaran justru seringkali\nmencuri rasa amanmu.",
      "Jika hari ini kamu ingin meletakkan semuanya\ndan menangis, silakan.\nKamu tidak harus selalu terlihat kuat di depanku.\nKamu sudah berjuang jauh lebih hebat\ndari yang orang lain tahu.",
      "Aku memang tidak bisa\nmenuliskan bab-bab skripsimu dalam semalam.\nAku belum mampu menghapus semua beban\ndari pundakmu dengan sekali tepuk tangan.\nAku juga tak punya kuasa\nuntuk mendiamkan riuh di dalam keluargamu.",
      "Aku hanyalah manusia biasa\nyang ikut merasakan sesak\nsetiap kali melihat matamu sembab\ndan bahumu turun karena lelah.",
      "Tapi satu hal yang pasti aku punya:\naku ada di sini.",
      "Jika skripsimu terasa seperti tebing yang terjal,\npegang tanganku—\nkita daki satu halaman demi satu halaman,\nperlahan saja.",
      "Jika kerasnya ekonomi membuatmu takut\nakan masa depan, ingatlah:\nkamu tidak sedang membangun segalanya sendirian.\nAku ikut menopang mimpimu,\nikut berdoa di setiap langkahmu.",
      "Dan jika rumahmu sedang tak terasa seperti rumah\nkarena riuh dan luka,\npulanglah ke aku.\nBiar pelukanku menjadi ruang paling sunyi\ndan paling aman buatmu—\ntempat kamu tak perlu menjelaskan apa-apa,\ntak perlu pura-pura baik-baik saja.",
      "Menemanimu di masa sulit ini\nbukan karena aku harus,\ntapi karena aku ingin.\nDi mataku, kamu terlalu berharga\nuntuk dibiarkan bertarung sendirian\ndi tengah badai sebesar ini.",
      "Kita jalani pelan-pelan ya, sayang.\nNanti, setelah semua badai ini reda,\nkita rayakan betapa hebatnya kamu\ntelah bertahan sampai di titik ini."
    ],
    // Hadiah/Voucher seru yang bisa diklaim Bela di akhir game
    vouchers: [
      "🍽️ Makan enak di tempat favorit Bela (bebas pilih!)",
      "🧋 Traktir Kopi / Matcha / Minuman kesukaan",
      "💆 1 hari penuh bebas bahas skripsi & revisi",
      "🎬 Jalan santai / nonton bareng akhir pekan ini",
      "🍰 Jajan manis / bakery favorit sepuasnya"
    ]
  },

  // Kalimat penyemangat random saat sundul blok [?] ala Mario
  mysteryQuotes: [
    "Semangat Bela! 💙",
    "Judulnya keren banget!",
    "Revisi tipis, gas terus!",
    "Bela pasti bisa! ✨",
    "Bangga banget sama kamu!",
    "Jangan lupa minum air ya!",
    "Sedikit lagi Sempro! 🎓",
    "Kamu hebat, Bel! 💖"
  ]
};
