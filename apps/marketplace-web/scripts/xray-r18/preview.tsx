import React,{StrictMode,Suspense} from 'react'
import {createRoot} from 'react-dom/client'
import {UnifiedCommandR18} from '../../angelcare-marketplace/store-xray/UnifiedCommandR18'
import {UnifiedTelemetryR18} from '../../angelcare-marketplace/store-xray/UnifiedTelemetryR18'
const telemetry=new URLSearchParams(location.search).has('telemetry')
createRoot(document.getElementById('root')!).render(<StrictMode><Suspense fallback={null}>{telemetry?<><UnifiedTelemetryR18/><section data-family="printables"><button id="action">Action</button><video id="media"/><h1>Public fixture</h1></section></>:<UnifiedCommandR18 minutes={1440} paused={true} refreshMs={5000}/>}</Suspense></StrictMode>)
