using Game;
using System.Text.Json;

void Check(bool valid, string label)
{
    if (!valid) throw new Exception(label);
}
for (int hero = 0; hero < 8; hero++)
{
    var w = new World { Hero = hero };
    string Visit(int id)
    {
        var p = World.Places[id];
        w.X = p.X;
        w.Z = p.Z;
        return w.Act(id);
    }
    w.Act(0);
    Check(w.Stage == 0, "Distance");
    for (int i = 0; i < World.Story.Length; i++)
    {
        if (i < 20) Visit(w.Goal!.Place);
        else
        {
            var destination = World.Places[w.Goal!.Place];
            w.X = destination.X;
            w.Z = destination.Z;
            w.Choose(i == 25 ? hero % 6 : 0);
        }
        w = JsonSerializer.Deserialize<World>(JsonSerializer.Serialize(w))!;
        Check(w.Stage == i + 1 && w.Hero == hero, "Save");
    }
    Check(w.Goal == null && w.Respect == 100 && w.Cash == 75000 && w.Title == World.Endings[hero % 6], "Final reward");
    w.Ending = -1;
    w.Advance(1500, true);
    Check(w.Energy == 0 && w.Food == 0 && w.Water == 0, "Survival");
    w.Cash = 0;
    Visit(0);
    Check(w.Food == 0, "Cannot afford");
    Visit(11);
    Visit(4);
    Check(w.Cash == 3500 && w.Scrap == 0, "Sale");
    Visit(6);
    Visit(0);
    Check(w.Food == 100 && w.Cash >= 0, "Meal");
    Visit(3);
    Check(w.Scrap + w.Fish == 1, "Catch");
}
Console.WriteLine("Passed for all eight characters.");
var town = new World();
var residents = town.Residents;
Check(residents.Select(r => r.Name).Distinct().Count() == 30, "Residents");
for (int i = 0; i < residents.Length; i++)
{
    town.X = residents[i].X;
    town.Z = residents[i].Z;
    town.Talk(i);
    Check(town.Talk(i).Contains("Ketemu lagi"), "Remembers conversation");
}
town.Advance(720);
var later = JsonSerializer.Deserialize<World>(JsonSerializer.Serialize(town))!;
Check(later.Visits.All(v => v == 2), "Resident memory survives reload");
Check(later.Residents.Zip(residents).All(pair => pair.First.Activity != pair.Second.Activity), "Daily schedules");
later.Stage = 7;
later.X = 82;
later.Z = 88;
later.Race(14000);
later.Race(20000);
Check(later.Races == 2 && later.BestMs == 14000, "Fastest lap");
later.X = -5;
later.Z = -30;
later.Catch(100);
later.Catch(0);
Check(later.Fish == 1 && later.Scrap == 1, "Fishing timing");
later.Stage = 25;
later.X = 21;
later.Z = -18;
later.Choose(3);
Check(later.Ending == -1, "Blocked unearned ending");
later.Choose(5);
Check(later.Title == "Kampung Bangkit", "Cooperative fallback");
Console.WriteLine("Schedules, memory, racing, fishing and ending gates passed.");
