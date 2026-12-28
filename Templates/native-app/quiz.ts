export const ages=['3-5','6-8','9-11','12-15'];
export function questions(age:string) {
  const band=ages.indexOf(age);
  if (band<0) {throw new Error('Select an age group');}
  return Array.from({length:12},(_,i)=>{
    const n=i+2;
    const step=(i%4)+1;
    const shapes=['●','▲','■','★'];
    let text:string, correct:string, choices:string[];
    if (band===0 && i%2===0) {
      correct=shapes[(i/2)%4];
      text='Match this shape\n'+correct;
      choices=[correct,...shapes.filter(x=>x!==correct).slice(0,2)];
    } else {
      let value:number;
      if (band===0) {value=1+(i%5);text='How many stars?\n'+'★ '.repeat(value);}
      else if (i%3===0) {
        const jump=step*band;
        text='What comes next?\n'+[n,n+jump,n+2*jump,'?'].join('   ');
        value=n+3*jump;
      } else if (band===1) {
        text=i%2?n+' + '+step+' = ?':(n+step)+' − '+step+' = ?';
        value=i%2?n+step:n;
      } else if (band===2) {
        text=i%2?n+' × '+step+' = ?':(n*step)+' ÷ '+step+' = ?';
        value=i%2?n*step:n;
      } else {
        text=i%2?'25% of '+(4*n)+' = ?':'3x + '+step+' = '+(3*n+step)+'\nFind x';
        value=n;
      }
      correct=String(value);
      choices=[correct,String(value+1),String(value>1?value-1:value+2)];
    }
    const shift=[1,0,2,2,1,2,0,1,0,2,0,1][i];
    return {text,correct,choices:[...choices.slice(shift),...choices.slice(0,shift)]};
  });
}
