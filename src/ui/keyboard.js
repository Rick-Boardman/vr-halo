// SPDX-License-Identifier: Apache-2.0
/** Draw keys through a panel's own hit-test aware button callback. */
export function drawKeyboard(button,type,upper,setUpper,x=14,y=368,width=620,row=44) {
  const dx=width/10;
  ["1234567890","qwertyuiop","asdfghjkl@","zxcvbnm.-_"].forEach((letters,j)=>{
    [...letters].forEach((ch,i)=>{
      const key=upper?ch.toUpperCase():ch;
      button(x+i*dx,y+j*row,dx-6,row-5,key,()=>type(key));
    });
  });
  const last=y+4*row;
  button(x,last,dx*1.8-6,row-5,"Shift",()=>setUpper(!upper),upper);
  button(x+dx*1.8,last,dx-6,row-5,"+",()=>type("+"));
  button(x+dx*2.8,last,dx*4-6,row-5,"Space",()=>type(" "));
  button(x+dx*6.8,last,dx*3.2-6,row-5,"Backspace",()=>type("Backspace"));
}
