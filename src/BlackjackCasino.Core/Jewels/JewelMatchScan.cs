using System.Numerics;

namespace BlackjackCasino.Core.Jewels;

// Identical run/square scoring to the Harmony evaluator, using an unsigned
// 64-bit union of hit cells instead of Pattern arrays, LINQ and hash sets.
public static class JewelMatchScan
{
    public static int Measure(ReadOnlySpan<int> colors,ReadOnlySpan<int> weights,bool powers){
        ulong hits=0;int bonus=0;
        for(int axis=0;axis<2;axis++)for(int line=0;line<8;line++){
            int stride=axis==0?1:8,offset=axis==0?line*8:line;
            for(int p=0;p<8;){
                int first=p,color=colors[offset+p++*stride];
                if(color<0)continue;
                while(p<8&&colors[offset+p*stride]==color)p++;
                int len=p-first;if(len<3)continue;
                for(int j=first;j<p;j++)hits|=1UL<<(offset+j*stride);
                if(powers&&len>=4)bonus+=len>=5?12:7;
            }
        }
        if(powers)for(int y=0;y<7;y++)for(int x=0;x<7;x++){
            int i=y*8+x,c=colors[i];
            if(c>=0&&colors[i+1]==c&&colors[i+8]==c&&colors[i+9]==c){
                hits|=0x303UL<<i;bonus+=7;
            }
        }
        while(hits!=0){
            int i=BitOperations.TrailingZeroCount(hits);
            bonus+=weights[i];hits&=hits-1;
        }
        return bonus;
    }
    public static bool HasMatch(ReadOnlySpan<int> c,bool powers){
        for(int i=0;i<64;i++){
            int color=c[i];if(color<0)continue;
            if(i%8<6&&c[i+1]==color&&c[i+2]==color||i<48&&c[i+8]==color&&c[i+16]==color)return true;
            if(powers&&i%8<7&&i<56&&c[i+1]==color&&c[i+8]==color&&c[i+9]==color)return true;
        }
        return false;
    }
}
