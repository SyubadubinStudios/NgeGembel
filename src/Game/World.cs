namespace Game;
public record Place(string Label, int X, int Z);
public record Mission(int Place, string Title, string Result);
public partial class World
{
    public static readonly Place[] Places = [
        new("Warung Bu Yati", -3, 5), new("Oyen", 4, -18), new("Pos ronda", 3, 18),
        new("Dermaga", -5, -30), new("Bank sampah", -20, -5), new("Bengkel", 20, 6),
        new("Pasar", -21, 17), new("Panggung", 21, -18), new("Paket", -4, -7),
        new("Bak air", 14, 21), new("Kebun", -20, -21), new("Gerobak", 4, -6),
        new("Kali Ciliwung", -96,-92), new("Kampung Ndeso",-96,92),
        new("Terminal Akhir Dunia",0,112), new("Kampung Nelayan",112,-108),
        new("Lereng Gunung",0,-124), new("Sirkuit RT",82,88)
    ];
    public static readonly Mission[] Story = [
        new(0,"Sapa Bu Yati","Bu Yati • Oyen kabur lagi! Coba cek dekat kali."),
        new(1,"Cari Oyen di dekat kali","Meong! Oyen ikut pulang."),
        new(0,"Antar Oyen ke warung","Bu Yati • Makasih! Nih, nasi uduk buat bekal."),
        new(2,"Lapor ke pos ronda","Pak RT • Bantu bersihkan kali sebelum hujan."),
        new(3,"Angkat sampah dari kali","Dapat ban bekas. Masih bisa didaur ulang!"),
        new(4,"Setor ban ke bank sampah","Bang Jali butuh bantuan di bengkel."),
        new(5,"Tambal ban Vespa","Vespa siap! Tekan V untuk naik atau turun."),
        new(8,"Ambil paket titipan","Paket cilok harus tiba di pasar selagi hangat."),
        new(6,"Antar cilok ke pasar","Bu Siti • Boleh minta tolong siram kebun?"),
        new(9,"Isi ember","Ember penuh. Hati-hati tumpah!"),
        new(10,"Siram kebun warga","Panen kangkung buat warung!"),
        new(0,"Kirim kangkung","Bu Yati • Tolong siapkan gerobak buat pentas."),
        new(11,"Rapikan gerobak","Gerobak aman. Yuk cek panggung."),
        new(7,"Cek suara panggung","Kabelnya putus. Cari bantuan bengkel."),
        new(5,"Ambil kabel cadangan","Kabel baru siap dipasang."),
        new(7,"Pasang kabel panggung","Pentas dimulai. Waktunya ronda!"),
        new(2,"Periksa laporan warga","Suara aneh dari kebun. Maling atau kucing?"),
        new(10,"Selidiki suara misterius","Ternyata kambing makan kangkung!"),
        new(6,"Kabari pemilik kambing","Kambing pulang. Warga menunggu di panggung."),
        new(7,"Rayakan pesta kampung","Pesta meriah! Warga lima kawasan mengundangmu."),
        new(12,"Bantu warga Ciliwung","Kali lebih bersih. Petani menunggu di Ndeso."),
        new(13,"Atur panen Ndeso","Panen terkirim. Terminal butuh kendaraan."),
        new(14,"Buka jalur angkot","Angkot mulai beroperasi ke pesisir."),
        new(15,"Bangun usaha nelayan","Warga gunung mengirim undangan pentas."),
        new(16,"Gelar pentas lereng","Pulang ke panggung untuk musyawarah."),
        new(7,"Tentukan masa depan kampung","Musyawarah selesai.")
    ];
    public int Hero { get; set; }
    public int Stage { get; set; }
    public int Time { get; set; } = 450;
    public int Cash { get; set; } = 15000;
    public int Food { get; set; } = 90;
    public int Water { get; set; } = 85;
    public int Energy { get; set; } = 100;
    public int Scrap { get; set; }
    public int Fish { get; set; }
    public int Respect { get; set; }
    public double X { get; set; }
    public double Z { get; set; } = 13;
    public bool Bike { get; set; }
    public bool Rain => Time / 90 % 4 == 2;
    public Mission? Goal => Story.ElementAtOrDefault(Stage);
    public string Cargo => Stage switch {
        2 => "Oyen", 5 => "Ban bekas", 8 => "Cilok", 10 => "Ember penuh",
        11 => "Kangkung", 15 => "Kabel", _ => "—"
    };
    public int Price => Ending == 1 ? 0 : (Rain ? 6000 : 5000) - (Hero == 1 ? 1000 : 0);
    public void Advance(int minutes, bool sprint = false)
    {
        for (int i = 0; i < minutes; i++)
        {
            Time++;
            if (Time % (Hero == 7 ? 12 : 8) == 0) Food = Math.Max(0, Food - 1);
            if (Time % (Hero == 6 ? 9 : 6) == 0) Water = Math.Max(0, Water - 1);
            Energy = Math.Clamp(Energy + (sprint ? -4 : Water * Food == 0 ? -1 : 1), 0, 100);
        }
    }
    public string Act(int id)
    {
        if (id < 0 || id >= Places.Length) return "Pilih lokasi di peta.";
        var p = Places[id];
        if (Math.Pow(X - p.X, 2) + Math.Pow(Z - p.Z, 2) > 9) return "Dekati lokasi dulu.";
        if (Goal is { } mission && mission.Place == id)
        {
            if (Stage >= 20) return "Pilih rencana warga.";
            Stage++;
            Respect += 5;
            Cash += 2000;
            if (Stage == 3) Food = Water = 100;
            if (Stage == 17) Advance((1260 - Time % 1440 + 1440) % 1440);
            return mission.Result;
        }
        switch (id)
        {
            case 0:
                if (Cash < Price) return "Uang kurang. Coba kerja di pasar.";
                Cash -= Price;
                Food = Water = 100;
                return "Nasi uduk dan es teh. Mantap!";
            case 1: return "Oyen • Meong!";
            case 2:
                Advance(360);
                Energy = 100;
                return "Tidur enam jam di pos ronda.";
            case 15:
            case 3:
                Advance(12);
                if (Random.Shared.Next(Hero == 0 ? 4 : 2) == 0) { Scrap++; return "Dapat kaleng bekas!"; }
                Fish++;
                return "Ikan ditandai untuk pemantauan air. Bukan untuk dijual.";
            case 4:
                if (Scrap == 0) return "Cari barang bekas di gerobak.";
                Cash += Scrap * (Ending == 5 ? 5500 : 3500);
                Scrap = 0;
                return "Barang bekas terjual!";
            case 8: return "Belum ada kiriman baru.";
            case 9: Water = 100; return "Minum air matang. Segar!";
            case 11: Advance(10); Scrap++; return "Menemukan barang bekas.";
            case 12: Scrap += 2; Advance(18); return "Dua kaleng diangkat dari kali.";
            case 13: Food = 100; Advance(24); return "Panen dan makan singkong.";
            case 14: Advance(20); Cash += 6000; return "Bantu angkot +Rp6000";
            case 16: Energy = 100; Advance(60); return "Istirahat di perkemahan.";
            case 17: return "Ikuti sirkuit setelah misi ketujuh.";
            default:
                int pay = id == 5 && Hero == 2 || id == 6 && Hero == 3 ? 8000 : 5000;
                Advance(40);
                if (id == 6 && Ending == 0 || id == 7 && Ending == 4) pay *= 2;
                Cash += pay;
                return (id switch { 5 => "Servis motor", 6 => "Jual cilok", 7 => "Mengamen", _ => "Berkebun" }) + $" +Rp{pay}";
        }
    }
}
