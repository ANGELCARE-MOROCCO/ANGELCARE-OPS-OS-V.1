import React from 'react';
import {createRoot} from 'react-dom/client';
import {Source} from '../angelcare-marketplace/kidflix/detail/shared';
import {PdfDownloadProvider} from '../angelcare-marketplace/kidflix/detail/PdfDownloadProvider';
const id='44444444-4444-4444-8444-444444444444';
const q=new URLSearchParams(location.search),locale=q.get('locale')==='fr'?'fr':q.get('locale')==='ar'?'ar':'en';
const m={key:'qa-pdf',releaseId:'22222222-2222-4222-8222-222222222222',title:'KidFlix — Learning PDF',family:'documents',definition:{downloadAllowed:q.get('download')!=='0',units:[{id:'u',assetId:id}],outputs:[{id:'whole-pdf',label:'PDF',assetId:id,mime:'application/pdf',scope:'whole',enabled:true}]},bindings:{media:{[id]:{url:'/api/angelcare-marketplace/media/'+id+'/qa.pdf',mime:'application/pdf'}}}};
createRoot(document.getElementById('root')!).render(<PdfDownloadProvider><Source m={m} id={id} locale={locale} primaryView alt="Learning PDF"/></PdfDownloadProvider>);
