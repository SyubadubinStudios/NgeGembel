namespace Game;

public record Resident(string Name, string Job, double X, double Z, string Activity);
public partial class World
{
    static readonly string[] Names = [
        "Pak RT", "Ningsih", "Joko", "Bima", "Murni", "Eko", "Ayu", "Ilham", "Sari", "Rizky",
        "Wawan", "Dewi", "Yusuf", "Lina", "Udin", "Nia", "Bambang", "Rini", "Asep", "Dina",
        "Raka", "Putri", "Wati", "Dedi", "Ratna", "Agus", "Nana", "Budi", "Intan", "Arif"
    ];
    static readonly string[] Jobs = ["pengurus RT", "penjahit", "mekanik", "nelayan", "pedagang", "petani"];
    public int[] Visits { get; set; } = new int[30];
    public int[] LastTalk { get; set; } = new int[30];
    public Resident[] Residents => Enumerable.Range(0, Names.Length).Select(Locate).ToArray();

    Resident Locate(int i)
    {
        var minute = (Time + 1440 - i % 5 * 12) % 1440;
        var lane = (i % 3 - 1) * 24 + (i / 3 % 5 - 2) * .85;
        var home = (i < 15 ? -1 : 1) * (27 + i % 4);
        var work = (i % 7 - 3) * 6;
        var (a,b,start,end,activity) = minute switch
        {
            < 360 => (home,home,0,360,"istirahat"),
            < 420 => (home,work,360,420,"berangkat kerja"),
            < 720 => (work,work,420,720,"bekerja"),
            < 780 => (work,0,720,780,"makan siang"),
            < 960 => (0,work,780,960,"kembali kerja"),
            < 1080 => (work,-home,960,1080,"jalan sore"),
            < 1260 => (-home,home,1080,1260,"pulang"),
            _ => (home,home,1260,1440,"istirahat")
        };
        double u = a + (b - a) * (minute - start) / (double)(end - start);
        return new(Names[i], Jobs[i % Jobs.Length], i < 15 ? lane : u, i < 15 ? u : lane,activity);
    }

    public string Talk(int index)
    {
        if (index is < 0 or >= 30) return "";
        var p = Locate(index);
        if (!Near(p.X,p.Z,4)) return "Warga itu sudah menjauh.";
        string greeting = Visits[index] == 0 ? $"Saya {p.Job} di sini." :
            LastTalk[index] / 1440 == Time / 1440 ? "Ketemu lagi hari ini!" : "Lama nggak kelihatan!";
        if (Visits[index] == 0 || LastTalk[index] / 1440 != Time / 1440) Respect += Hero == 5 ? 2 : 1;
        Visits[index]++;
        LastTalk[index] = Time;
        string line = Rain ? "Jalan licin, hati-hati." : p.Activity == "istirahat" ? "Besok mampir lagi, ya." :
            Stage == 1 ? "Oyen dekat kali, di utara." : $"Saya lagi {p.Activity}.";
        return $"{p.Name} • {greeting} {line}";
    }
}
