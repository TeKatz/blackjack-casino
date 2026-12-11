using BlackjackCasino.Core.Jewels;
namespace BlackjackCasino.Tests;

public sealed class JewelMatchScanTests
{
    // Independent reference mirrors the old Pattern/HashSet implementation.
    private static (int Score,bool HasMatch) Reference(int[] c,int[] w,bool powers){
        var hits=new HashSet<int>();int bonus=0;
        void Add(IEnumerable<int> cells){
            var a=cells.ToArray();hits.UnionWith(a);
            if(powers&&a.Length>=4)bonus+=a.Length>=5?12:7;
        }
        for(int axis=0;axis<2;axis++)for(int line=0;line<8;line++){
            int At(int p)=>axis==0?line*8+p:p*8+line;
            for(int p=0;p<8;){
                int first=p,color=c[At(p++)];
                while(p<8&&color>=0&&c[At(p)]==color)p++;
                if(color>=0&&p-first>=3)Add(Enumerable.Range(first,p-first).Select(At));
            }
        }
        if(powers)for(int y=0;y<7;y++)for(int x=0;x<7;x++){
            int i=y*8+x,color=c[i];
            if(color>=0&&c[i+1]==color&&c[i+8]==color&&c[i+9]==color)Add([i,i+1,i+8,i+9]);
        }
        return(hits.Sum(i=>w[i])+bonus,hits.Count!=0);
    }
    [Fact]
    public void AllocationFreeScanAgreesWithOriginalForRandomHolesRunsAndSquares(){
        var rng=new Random(95713);
        for(int trial=0;trial<2048;trial++){
            int palette=trial%5+1;
            var board=Enumerable.Range(0,64).Select(_=>rng.Next(8)==0?-1:rng.Next(palette)).ToArray();
            var weights=Enumerable.Range(0,64).Select(_=>rng.Next(1,60)).ToArray();
            foreach(bool powers in new[]{false,true}){
                var expected=Reference(board,weights,powers);
                Assert.Equal(expected.Score,JewelMatchScan.Measure(board,weights,powers));
                Assert.Equal(expected.HasMatch,JewelMatchScan.HasMatch(board,powers));
            }
        }
    }
    [Fact]
    public void RepeatedMatchScanDoesNotAllocateManagedObjects(){
        var board=Enumerable.Range(0,64).Select(i=>(i/8+i%8)%4).ToArray();
        var weights=Enumerable.Repeat(3,64).ToArray();
        board[0]=board[1]=board[2]=0;
        // Warm both paths through tiered JIT/PGO before measuring steady-state
        // allocations. Runtime housekeeping can still land in one sample.
        int sum=0;
        for(int i=0;i<30000;i++){sum+=JewelMatchScan.Measure(board,weights,true);if(JewelMatchScan.HasMatch(board,true))sum++;}
        long[] samples=new long[5];
        for(int sample=0;sample<samples.Length;sample++){
            long before=GC.GetAllocatedBytesForCurrentThread();
            for(int i=0;i<10000;i++){sum+=JewelMatchScan.Measure(board,weights,true);if(JewelMatchScan.HasMatch(board,true))sum++;}
            samples[sample]=GC.GetAllocatedBytesForCurrentThread()-before;
        }
        Assert.True(sum>0);
        // Keep the zero-byte requirement: a sustained per-scan allocation
        // cannot pass. Require a majority of independent batches to be zero.
        Assert.True(samples.Count(bytes=>bytes==0)>=3,
            $"Expected at least three allocation-free batches; measured [{string.Join(", ",samples)}] bytes.");
    }
}
