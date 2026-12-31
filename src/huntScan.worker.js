import {scan} from './huntScan.js';

self.onmessage=async({data:file})=>{
  let bitmap;
  try{
    bitmap=await createImageBitmap(file);
    const {width,height}=bitmap;
    if(width*height>20000000||width<200||height<60)throw Error('size');
    const ctx=new OffscreenCanvas(width,height).getContext('2d');
    ctx.drawImage(bitmap,0,0);
    self.postMessage(scan(ctx.getImageData(0,0,width,height)));
  }catch{
    self.postMessage({error:true});
  }finally{
    bitmap?.close();
  }
};
