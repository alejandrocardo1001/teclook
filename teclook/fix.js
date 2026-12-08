const fs = require('fs');
const path = 'C:\\Teclook plataforma\\teclook\\src\\app\\profile\\profile.component.ts';
let content = fs.readFileSync(path, 'utf8');
let lines = content.split(/\r?\n/);
// comment iconHtml method
for(let i=0; i<lines.length; i++){
  if(lines[i].includes('iconHtml')){
    let start = i;
    while(start>0){
      const t = lines[start];
      if(/^\s*(public|private|protected|get|set)?\s*\w+.*\(/.test(t) || /^\s*iconHtml\s*\(/.test(t)){
        break;
      }
      start--;
    }
    let brace=0, inM=false, end=i;
    for(let j=start; j<lines.length; j++){
      const open=(lines[j].match(/\{/g)||[]).length;
      const close=(lines[j].match(/\}/g)||[]).length;
      if(!inM && open>0){ inM=true; brace+=open-close; }
      else if(inM){ brace+=open-close; }
      if(inM && brace<=0 && close>0){ end=j; break; }
    }
    for(let k=start; k<=end; k++){
      if(lines[k].trim() && !lines[k].trim().startsWith('//')) lines[k] = '// ' + lines[k];
    }
    break;
  }
}
// fix this:
for(let i=0; i<lines.length; i++){
  if(lines[i].match(/this\s*:\s*\./)){
    lines[i] = lines[i].replace(/this\s*:\s*\./g, 'this.');
  }
}
fs.writeFileSync(path, lines.join('\n'), 'utf8');
console.log('done');
