/** Presentation only; the native core validates all moves and completion. */
export function markedRuns(marks:readonly number[]):number[]{
 const runs:number[]=[];let count=0;
 for(const mark of marks){if(mark===1)count++;else if(count){runs.push(count);count=0;}}
 if(count)runs.push(count);
 return runs.length?runs:[0];
}
export function lineMatches(marks:readonly number[],clue:readonly number[]):boolean{
 const runs=markedRuns(marks);
 return runs.length===clue.length&&runs.every((n,i)=>n===clue[i]);
}
export function previewMark(previous:number,tool:number):number{
 return previous===tool?0:tool;
}

/** Absolute queued edits are idempotent on a snapshot that already contains them. */
export function applyPaintPreview(marks:readonly number[],edits:readonly {index:number;mark:number}[]):number[]{
 const result=marks.slice();
 for(const {index,mark} of edits)if(Number.isInteger(index)&&index>=0&&index<result.length&&Number.isInteger(mark)&&mark>=0&&mark<=2)result[index]=mark;
 return result;
}

/** Only a matching bridge reply (or explicit timeout) advances this counter. */
export function paintAcknowledged(sentAt:number,received:number):boolean{
 return received>sentAt;
}
