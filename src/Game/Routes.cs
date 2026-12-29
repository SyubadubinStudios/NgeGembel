namespace Game;

public partial class World
{
    public static readonly string[] Endings = [
        "Sultan Kampung", "Pahlawan RT", "Raja Vespa", "Juragan Lele", "Legenda Jalanan", "Kampung Bangkit"
    ];
    public static readonly string[] Outcomes = [
        "Kios baru mempekerjakan warga pasar. Penjualan cilok kini lebih untung.",
        "Pos ronda membuka dapur bersama. Makan di warung kini gratis.",
        "Bengkel menjadi tim balap resmi. Bonus kemenangan naik dua kali lipat.",
        "Kolam budidaya dibuka. Setiap tangkapan membantu dana riset ikan.",
        "Panggung keliling mulai tur. Pendapatan mengamen naik.",
        "Koperasi menyatukan enam kawasan. Harga barang bekas naik."
    ];
    public int Ending { get; set; } = -1;
    public int[] RouteVotes { get; set; } = new int[6];
    public int Races { get; set; }
    public int BestMs { get; set; }
    public string? Title => Ending >= 0 ? Endings[Ending] : null;
    public bool Near(double x,double z,double range = 3) => Math.Pow(X-x,2) + Math.Pow(Z-z,2) <= range*range;

    public string Choose(int choice)
    {
        if (Goal is not { } goal || Stage < 20 || !Near(Places[goal.Place].X, Places[goal.Place].Z)) return "Dekati tujuan.";
        if (Stage == 25)
        {
            if (choice is < 0 or >= 6 || (choice != 5 && RouteVotes[choice] == 0)) return "Jalur ini belum terbuka.";
            Ending = choice;
            Stage++;
            return Outcomes[choice];
        }
        if (choice is < 0 or > 1) return "Pilih bantuan.";
        RouteVotes[choice == 0 ? Stage-20 : 5]++;
        if (choice == 0) Cash += 4000;
        else Respect += 10;
        Stage++;
        return goal.Result;
    }

    public string Race(int ms)
    {
        if (Stage < 7 || !Near(82,88) || ms is < 5000 or > 90000) return "Balapan belum selesai.";
        Races++;
        BestMs = BestMs == 0 ? ms : Math.Min(ms, BestMs);
        int prize = (ms < 35000 ? 12000 : 4000) * (Ending == 2 ? 2 : 1);
        Cash += prize;
        Advance(30);
        return $"Finis {ms / 1000.0:F2} detik • +Rp{prize}";
    }

    public string Catch(int score)
    {
        if (!Near(-5,-30) && !Near(112,-108)) return "Cari dermaga.";
        Advance(12);
        if (score < (Hero == 0 ? 38 : 52)) { Scrap++; return "Ikan lepas. Kaleng bekas tersangkut!"; }
        Fish++;
        if (Ending == 3) Cash += 4000;
        return score >= 90 ? "Gabus besar! Dicatat untuk riset." : "Lele ditandai untuk pemantauan air.";
    }
}
