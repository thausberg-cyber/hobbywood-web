from pathlib import Path
import fitz, json, base64, io
from PIL import Image,ImageOps,ImageDraw
root=Path('drawing-audit-results')
for pdf in sorted(root.glob('*.pdf')):
    doc=fitz.open(pdf)
    print('PDF_PAGES',json.dumps({'name':pdf.stem,'pages':len(doc),'mm':[[round(p.rect.width*25.4/72,2),round(p.rect.height*25.4/72,2)] for p in doc]},ensure_ascii=False),flush=True)
    for i,p in enumerate(doc):
        pix=p.get_pixmap(matrix=fitz.Matrix(950/max(p.rect.width,p.rect.height),950/max(p.rect.width,p.rect.height)),colorspace=fitz.csGRAY,alpha=False)
        image=Image.frombytes('L',(pix.width,pix.height),pix.samples).quantize(colors=12)
        name=pdf.stem+'_Blatt_'+str(i+1)
        image.save(root/(name+'.png'),optimize=True)
        # Actual rasterized PDF, compressed visual evidence in the job log.
        # Avoid duplicate Backrahmen export and include every other sheet.
        if pdf.stem=='Chromium_Backrahmen_2':continue
        buf=io.BytesIO();image.save(buf,format='PNG',optimize=True)
        data=base64.b64encode(buf.getvalue()).decode()
        print('VIS_START',name,len(data),flush=True)
        for j in range(0,len(data),3500):print('VIS_DATA',data[j:j+3500],flush=True)
        print('VIS_END',name,flush=True)
