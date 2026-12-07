'use strict';
const $ = id => document.getElementById(id);
const state = {apiUrl:'',apiKey:'',connected:false,file:null,previewUrl:null,result:null,job:'',assetUrls:[]};
const escapeHTML = value => String(value??'').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pages = ['home','upload','result'];
function go(page){if(page==='result'&&!state.result)return;if(!pages.includes(page))return;document.querySelectorAll('.page').forEach(el=>el.classList.toggle('active',el.id===`page-${page}`));document.querySelectorAll('.nav-item').forEach(el=>el.classList.toggle('active',el.dataset.page===page));$('breadcrumb').textContent=({home:'Beranda',upload:'Beranda / Klasifikasi',result:'Beranda / Klasifikasi / Hasil'})[page];window.scrollTo({top:0,behavior:'instant'});}
document.querySelectorAll('[data-page]').forEach(el=>el.addEventListener('click',e=>{e.preventDefault();go(el.dataset.page)}));document.querySelectorAll('[data-goto]').forEach(el=>el.addEventListener('click',()=>go(el.dataset.goto)));
function setMessage(t,error=false){$('uploadMessage').textContent=t;$('uploadMessage').classList.toggle('error',error)}
function updateAnalyze(){ $('analyzeButton').disabled=!(state.file&&state.connected); }
function clearFile(){state.file=null;if(state.previewUrl)URL.revokeObjectURL(state.previewUrl);state.previewUrl=null;$('fileInput').value='';$('selectedFile').hidden=true;updateAnalyze();}
function chooseFile(file){if(!file)return;if(!/^image\/(jpeg|png)$/.test(file.type)||!(/\.(jpg|jpeg|png)$/i.test(file.name))){setMessage('Pilih foto JPG, JPEG, atau PNG.',true);return;}if(file.size>12*1024*1024){setMessage('Ukuran foto maksimal 12 MB.',true);return;}clearFile();state.file=file;state.previewUrl=URL.createObjectURL(file);$('preview').src=state.previewUrl;$('fileName').textContent=file.name;$('fileSize').textContent=(file.size/1024/1024).toFixed(2)+' MB';$('selectedFile').hidden=false;setMessage(state.connected?'Foto siap dianalisis.':'Foto dipilih. Hubungkan Colab dahulu.');updateAnalyze();}

// Kamera tidak memerlukan perubahan API Colab. Hasil foto dikonversi
// menjadi File JPEG dan langsung menggunakan alur chooseFile() yang sama.
let activeCameraStream=null;
let cameraFacing='environment';
let cameraRequestVersion=0;
function stopCameraStream(){
  if(activeCameraStream){activeCameraStream.getTracks().forEach(track=>track.stop());activeCameraStream=null;}
  const video=$('cameraVideo');if(video){video.pause();video.srcObject=null;}
  $('captureButton').disabled=true;
}
function closeCameraDialog(){
  cameraRequestVersion++;
  stopCameraStream();
  $('cameraDialog').hidden=true;
  $('openCameraButton').focus();
}
function cameraStatus(message,error=false){
  $('cameraStatus').textContent=message;
  $('cameraStatus').classList.toggle('error',error);
}
async function startCamera(){
  const requestId=++cameraRequestVersion;
  stopCameraStream();
  cameraStatus('Meminta izin kamera…');
  $('switchCamera').disabled=true;
  if(!navigator.mediaDevices?.getUserMedia){
    cameraStatus('Browser ini tidak mendukung pratinjau kamera. Coba tombol “Buka Kamera HP” di bawah.',true);
    $('switchCamera').disabled=false;
    return;
  }
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:cameraFacing},width:{ideal:1280},height:{ideal:960}}});
    if(requestId!==cameraRequestVersion||$('cameraDialog').hidden){stream.getTracks().forEach(t=>t.stop());return;}
    activeCameraStream=stream;
    const video=$('cameraVideo');
    video.srcObject=stream;
    await video.play();
    if(requestId!==cameraRequestVersion||$('cameraDialog').hidden)return;
    $('captureButton').disabled=!(video.videoWidth&&video.videoHeight);
    cameraStatus('Kamera aktif. Arahkan ke daun, lalu tekan “Ambil Foto”.');
  }catch(error){
    if(requestId!==cameraRequestVersion)return;
    stopCameraStream();
    const detail=error?.name==='NotAllowedError'?'Izin kamera ditolak. Aktifkan izin kamera pada browser.':
      error?.name==='NotFoundError'?'Tidak ada kamera yang tersedia di perangkat.':
      error?.name==='NotReadableError'?'Kamera sedang digunakan aplikasi lain.':
      'Kamera tidak dapat diakses. Gunakan localhost/HTTPS atau kamera bawaan HP.';
    cameraStatus(detail+' '+(error?.name||''),true);
  }finally{if(requestId===cameraRequestVersion)$('switchCamera').disabled=false;}
}
$('openCameraButton').addEventListener('click',()=>{
  $('cameraDialog').hidden=false;
  $('closeCamera').focus();
  startCamera();
});
$('closeCamera').addEventListener('click',closeCameraDialog);
$('cameraDialog').addEventListener('click',event=>{if(event.target===$('cameraDialog'))closeCameraDialog();});
$('switchCamera').addEventListener('click',async()=>{
  cameraFacing=cameraFacing==='environment'?'user':'environment';
  await startCamera();
});
$('captureButton').addEventListener('click',async()=>{
  const video=$('cameraVideo');
  if(!activeCameraStream||!video.videoWidth||!video.videoHeight){cameraStatus('Kamera belum siap. Coba kembali.',true);return;}
  $('captureButton').disabled=true;
  cameraStatus('Menyiapkan foto…');
  try{
    const maxDimension=2560;
    const scale=Math.min(1,maxDimension/Math.max(video.videoWidth,video.videoHeight));
    const canvas=document.createElement('canvas');
    canvas.width=Math.round(video.videoWidth*scale);
    canvas.height=Math.round(video.videoHeight*scale);
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('Canvas tidak tersedia.');
    ctx.drawImage(video,0,0,canvas.width,canvas.height);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));
    if(!blob)throw Error('Foto gagal disimpan.');
    const dateLabel=new Date().toISOString().replace(/[:.]/g,'-');
    const file=new File([blob],`cabaisense_kamera_${dateLabel}.jpg`,{type:'image/jpeg',lastModified:Date.now()});
    closeCameraDialog();
    chooseFile(file);
    setMessage(state.connected?'Foto kamera siap dianalisis.':'Foto kamera tersimpan di pratinjau. Hubungkan Colab untuk menganalisis.');
  }catch(error){cameraStatus('Gagal mengambil foto: '+error.message,true);$('captureButton').disabled=false;}
});
$('nativeCameraButton').addEventListener('click',()=>{
  closeCameraDialog();
  $('nativeCaptureInput').click();
});
$('nativeCaptureInput').addEventListener('change',event=>{
  const file=event.target.files?.[0];
  event.target.value='';
  if(!file)return;
  // Beberapa HP mengembalikan ekstensi atau MIME di luar JPG/PNG.
  // Aplikasi tetap memakai validasi upload yang sama dengan file galeri.
  chooseFile(file);
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape'&&!$('cameraDialog').hidden){event.stopPropagation();closeCameraDialog();}
});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden&&!$('cameraDialog').hidden)closeCameraDialog();
});
window.addEventListener('pagehide',stopCameraStream);

$('fileInput').addEventListener('change',e=>chooseFile(e.target.files[0]));$('pickButton').addEventListener('click',e=>{e.stopPropagation();$('fileInput').click();});$('dropArea').addEventListener('click',e=>{if(e.target.closest('button'))return;$('fileInput').click()});$('dropArea').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();$('fileInput').click();}});
for(const event of ['dragover','dragenter'])$('dropArea').addEventListener(event,e=>{e.preventDefault();$('dropArea').classList.add('drag')});for(const event of ['drop','dragleave'])$('dropArea').addEventListener(event,e=>{e.preventDefault();$('dropArea').classList.remove('drag')});$('dropArea').addEventListener('drop',e=>chooseFile(e.dataTransfer.files?.[0]));$('removeFile').addEventListener('click',clearFile);
function modal(open){$('settingsDialog').hidden=!open;} $('settingsButton').addEventListener('click',()=>modal(true));$('closeSettings').addEventListener('click',()=>modal(false));$('settingsDialog').addEventListener('click',e=>{if(e.target===$('settingsDialog'))modal(false)});document.addEventListener('keydown',e=>{if(e.key==='Escape')modal(false)});
const endpoint = path => state.apiUrl.replace(/\/$/,'')+path;
async function parseError(response){let body;try{body=await response.json()}catch{return 'HTTP '+response.status}return typeof body.detail==='string'?body.detail:'HTTP '+response.status;}
$('connectButton').addEventListener('click',async()=>{const url=$('apiUrl').value.trim().replace(/\/$/,'');const key=$('apiKey').value.trim();if(!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(url)){ $('connectionInfo').textContent='Masukkan URL HTTPS yang benar dari Colab.';return;}if(!key){$('connectionInfo').textContent='Masukkan API key yang dicetak Colab.';return;}state.connected=false;updateAnalyze();$('connectButton').disabled=true;$('connectionInfo').textContent='Memeriksa koneksi...';try{const r=await fetch(url+'/health',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error(await parseError(r));const d=await r.json();if(!d.ready||!Array.isArray(d.classes)||d.classes.length!==5)throw Error('Model belum siap atau jumlah kelas bukan lima.');state.apiUrl=url;state.apiKey=key;state.connected=true;$('connectionBadge').textContent='● Colab terhubung';$('connectionBadge').classList.add('ready');$('connectionInfo').textContent='Terhubung. Kelas: '+d.classes.join(', ');updateAnalyze();setMessage(state.file?'Foto siap dianalisis.':'Pilih foto untuk memulai.');}catch(e){$('connectionBadge').textContent='● Belum terhubung';$('connectionBadge').classList.remove('ready');$('connectionInfo').textContent='Koneksi gagal: '+e.message;}finally{$('connectButton').disabled=false;}});
$('analyzeButton').addEventListener('click',async()=>{if(!state.file||!state.connected)return;const form=new FormData();form.append('files',state.file,state.file.name);form.append('make_gradcam','true');$('analyzeButton').disabled=true;$('analyzeButton').textContent='Menganalisis...';setMessage('Foto diproses di Google Colab.');try{const res=await fetch(endpoint('/analyze'),{method:'POST',headers:{'X-API-Key':state.apiKey},body:form});if(!res.ok)throw Error(await parseError(res));const result=await res.json();if(result.count!==1||!result.results?.[0])throw Error('Respons API tidak sesuai untuk satu foto.');state.result=result.results[0];state.job=result.job;await renderResult();$('navResults').disabled=false;go('result');}catch(e){setMessage('Analisis gagal: '+e.message,true);}finally{$('analyzeButton').textContent='Analisis Foto →';updateAnalyze();}});
async function fetchAsset(filename){if(!filename)return null;const resp=await fetch(endpoint(`/jobs/${encodeURIComponent(state.job)}/files/${encodeURIComponent(filename)}`),{headers:{'X-API-Key':state.apiKey}});if(!resp.ok)throw Error(await parseError(resp));const blob=await resp.blob();const url=URL.createObjectURL(blob);state.assetUrls.push(url);return url;}
// Penjelasan disesuaikan dengan nama kelas, namun tidak menyimpulkan
// bahwa hotspot pasti berimpit dengan gejala. Tidak mengubah API ataupun heatmap.
const panduanKelas = {
  'healthy leaf': 'Amati apakah aktivasi muncul pada struktur daun yang tampak hijau dan sehat. Area aktivasi tidak otomatis membuktikan daun bebas gangguan.',
  'curl virus': 'Bandingkan area aktivasi dengan daun yang menggulung, berkerut, atau berubah bentuk. Perhatikan bila hotspot justru muncul di latar.',
  'leaf spot': 'Bandingkan area aktivasi dengan bercak cokelat atau kehitaman pada permukaan daun. Kesesuaian lokasi perlu diperiksa langsung dari overlay.',
  'nutrition deficiency': 'Bandingkan area aktivasi dengan bagian daun yang menguning atau mengalami perubahan warna. Perubahan warna tidak selalu mengonfirmasi penyebab tertentu.',
  'white spot': 'Bandingkan area aktivasi dengan bercak putih yang tampak pada permukaan daun. Hotspot Grad-CAM tidak otomatis menunjukkan letak bercak.'
};
function guidanceForClass(cls){return panduanKelas[String(cls||'').trim().toLowerCase()] || 'Bandingkan area aktivasi dengan karakteristik visual pada daun, kemudian periksa apakah hotspot terletak di daun atau di latar belakang.';}
function interpretation(row){
  const cls=String(row.prediction||'kelas tidak diketahui');
  const score=Number(row.confidence);
  const prob=Number.isFinite(score)?score.toFixed(2)+'%':'—';
  if(!row.cam_file) return `Model memprediksi ${cls} dengan probabilitas ${prob}. Grad-CAM tidak tersedia untuk foto ini, sehingga kontribusi spasial tidak dapat diinterpretasikan.`;
  return `Model memprediksi ${cls} dengan probabilitas ${prob}. Overlay Grad-CAM memperlihatkan distribusi aktivasi untuk kelas tersebut. ${guidanceForClass(cls)} Kesimpulan lokasi gejala tidak dapat ditentukan hanya dari warna heatmap.`;
}
async function renderResult(){
  const row=state.result;
  for(const url of state.assetUrls)URL.revokeObjectURL(url);state.assetUrls=[];
  $('resultFilename').textContent=row.filename;
  $('predictedClass').textContent=row.prediction;
  $('confidence').textContent=Number(row.confidence).toFixed(2)+'%';
  $('interpretationText').textContent=interpretation(row);
  $('symptomClass').textContent=row.prediction;
  $('symptomReference').textContent=guidanceForClass(row.prediction);
  $('gradcamLayer').textContent=row.layer || (row.cam_file?'Tidak tercantum':'Tidak tersedia');
  $('probabilities').innerHTML=Object.entries(row.probabilities||{}).map(([cls,prob])=>
    `<div class="prob-row${cls===row.prediction?' top':''}"><span>${escapeHTML(cls)}</span><small>${Number(prob).toFixed(2)}%</small><div class="prob-bar"><b style="width:${Math.min(100,Math.max(0,Number(prob)))}%"></b></div></div>`
  ).join('');
  $('camImg').hidden=true;$('camFallback').hidden=true;
  try{$('originalImg').src=await fetchAsset(row.image_file)}catch{$('originalImg').src=state.previewUrl||''}
  if(row.cam_file){try{$('camImg').src=await fetchAsset(row.cam_file);$('camImg').hidden=false}catch{$('camFallback').hidden=false}}
  else{$('camFallback').hidden=false}
}
$('newAnalysis').addEventListener('click',()=>{clearFile();go('upload')});$('downloadResult').addEventListener('click',()=>{if(!state.result)return;const r=state.result;const text=['CabaiSense — Ringkasan Hasil Klasifikasi','Foto: '+r.filename,'Prediksi: '+r.prediction,'Confidence: '+Number(r.confidence).toFixed(2)+'%','',...Object.entries(r.probabilities||{}).map(([k,v])=>k+': '+Number(v).toFixed(2)+'%'),'',interpretation(r),'','Catatan: Confidence bukan akurasi; hasil ini bukan diagnosis definitif.'].join('\n');const url=URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='hasil_klasifikasi_cabai.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)});
