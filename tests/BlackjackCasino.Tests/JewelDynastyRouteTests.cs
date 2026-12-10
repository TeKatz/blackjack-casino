using BlackjackCasino.Core.Jewels;
namespace BlackjackCasino.Tests;

public sealed class JewelDynastyRouteTests
{
    public static IEnumerable<object[]> Routes()=>new object[][]{
        new object[]{51,"45:46 41:49"},
        new object[]{52,"45:53 34:42 36:37 21:29"},
        new object[]{53,"39:47 33:34 36:44 36:44 43:44 27:35 9:10"},
        new object[]{54,"42:43 50:58"},
        new object[]{55,"25:33 44:52 33:34 0:8 0:1 29:30 25:26 43:51 57:58 46:54 5:13 11:12 35:36"},
        new object[]{56,"36:37"},
        new object[]{57,"53:61 25:33"},
        new object[]{58,"38:46 33:41 62:63 32:33 42:50"},
        new object[]{59,"11:19 19:27 44:45 10:11 35:43 48:56 20:28 49:57 41:49 14:22 19:20 36:44 36:37 19:20"},
        new object[]{60,"27:28 19:20 15:23"},
        new object[]{61,"53:61 29:37 47:55"},
        new object[]{62,"41:42 20:28 27:35 22:30 21:29 54:62 38:46"},
        new object[]{63,"19:27 59:60 51:59"},
        new object[]{64,"42:50 51:52 30:38 62:63 21:29 44:52 50:51 45:46 45:53"},
        new object[]{65,"36:44 36:37 28:36 50:51 21:22 18:19 35:43"},
        new object[]{66,"38:39"},
        new object[]{67,"25:33 11:12 28:29 39:47 29:37 28:29 32:40 44:45 16:17 43:51 41:42 20:21 59:60"},
        new object[]{68,"9:10 35:43 53:54 44:45 25:26"},
        new object[]{69,"35:36 41:49 23:31 42:50 38:39 22:23"},
        new object[]{70,"12:13 17:18"},
        new object[]{71,"26:27 36:37"},
        new object[]{72,"42:43 38:46 18:26 16:24 50:58 53:54 51:52"},
        new object[]{73,"27:28 27:28 38:39 26:27 36:44 35:43"},
        new object[]{74,"27:28 28:36"},
        new object[]{75,"27:28 9:10"},
        new object[]{76,"18:19 51:59"},
        new object[]{77,"20:21 29:30"},
        new object[]{78,"47:55"},
        new object[]{79,"27:28 19:27 33:34 36:44 10:18 12:20 50:51 41:49 16:17 21:29 18:19 5:6 33:34 26:27"},
        new object[]{80,"27:28 32:33 29:37"},
        new object[]{81,"51:59 57:58 18:19 60:61"},
        new object[]{82,"20:28 36:44 37:45 53:54 27:28 28:29 44:45"},
        new object[]{83,"27:35 27:28 9:10 13:21 18:26 10:11 35:43 26:27 19:20 27:28 13:14 29:37 20:28"},
        new object[]{84,"60:61 11:12 25:26"},
        new object[]{85,"38:46 21:29 27:35 40:41 40:41 24:25 30:31 20:28 10:18 18:26 24:32 18:26 10:18 33:41 32:33 35:36 0:1 10:18 32:40 17:18 26:27"},
        new object[]{86,"27:28 34:42 32:33 34:42 33:41 34:35 24:32 41:42"},
        new object[]{87,"19:27 42:50 5:13 9:10 1:2 18:19 11:19 27:28 14:22 13:21 10:18 3:11 26:27 12:20 2:3 18:19 26:34 58:59"},
        new object[]{88,"49:50 13:14 50:51 35:36 33:34 26:27 50:58 58:59"},
        new object[]{89,"24:32 26:34 40:41"},
        new object[]{90,"27:28 36:37"},
        new object[]{91,"19:20 26:27 25:26 26:27"},
        new object[]{92,"18:26 27:28 10:11 34:42 28:36 25:26 36:44 36:44 18:26 26:27"},
        new object[]{93,"42:50 20:21 52:60 26:27 3:11 8:9 9:10 17:25 25:33 1:9 11:12 16:17 32:33 26:27 35:43 8:16 29:37"},
        new object[]{94,"27:28 51:59 50:51 34:35"},
        new object[]{95,"42:50 28:36 36:44 19:20 38:39 34:35 44:52"},
        new object[]{96,"35:43 49:50"},
        new object[]{97,"20:28 45:46 25:26 25:33 42:43 36:37"},
        new object[]{98,"35:36 1:2 46:54 30:31 21:29 38:39 6:14 23:31 30:38 16:24"},
        new object[]{99,"12:20 41:49"},
        new object[]{100,"27:28 49:50 50:58"}
    };
    [Theory]
    [MemberData(nameof(Routes))]
    public void AuthoredDynastyRouteWinsWithoutAdaptiveHelp(int level,string route){
        var run=JewelRun.Start(level,0,false);
        foreach(var token in route.Split(' ')){
            var p=token.Split(':');
            Assert.Equal("playing",run.Result);
            Assert.True(run.Swap(int.Parse(p[0]),int.Parse(p[1])).Accepted,$"Level {level}, swap {token}");
            Assert.True(run.Valid());
        }
        Assert.Equal("win",run.Result);
        Assert.Equal(0,run.HelpedRefills);
    }
}
