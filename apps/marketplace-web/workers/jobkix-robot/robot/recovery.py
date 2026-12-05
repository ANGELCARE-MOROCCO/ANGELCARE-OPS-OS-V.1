"""Direct vacancy-page recovery, using the native leased mission and existing session."""
import asyncio,json,time
from .contracts import RobotFailure
from .security import permitted
from .smart_extract import enrich

class RecoveryExecutor:
    def __init__(self,session,targets,controls,checkpoint,save,emit):
        self.session,self.targets,self.controls=session,targets,controls
        self.last_durable=json.loads(json.dumps(checkpoint or {}))
        self.checkpoint=dict(self.last_durable)
        self.save,self.emit=save,emit
        self.progress={"step":"recover_missing_data","records":int(self.checkpoint.get("recoveryIndex",0)),"total":len(targets)}
        self.stop_state=None
        self.started=time.monotonic()
        self.prior=float(self.checkpoint.get("elapsedSeconds",0))
    async def persist(self,force=False):
        # Cursor advances only after an acknowledged per-item receipt.
        await self.save(self.checkpoint,self.progress)
        self.last_durable=json.loads(json.dumps(self.checkpoint))
    async def run(self):
        for i in range(int(self.checkpoint.get("recoveryIndex",0)),len(self.targets)):
            if self.stop_state: raise RobotFailure("OPERATOR_CONTROL",self.stop_state)
            elapsed=time.monotonic()-self.started
            if elapsed>=self.controls["sliceSeconds"]: raise RobotFailure("EXECUTION_SLICE_COMPLETE","queued")
            if self.controls.get("maxMinutes") is not None and self.prior+elapsed>=self.controls["maxMinutes"]*60: raise RobotFailure("TIME_BUDGET_REACHED","partial")
            if self.controls.get("maxPages") is not None and i>=self.controls["maxPages"]: raise RobotFailure("PAGE_BUDGET_REACHED","partial")
            if self.controls.get("maxResults") is not None and i>=self.controls["maxResults"]: raise RobotFailure("RESULT_BUDGET_REACHED","partial")
            t=self.targets[i]
            data={"title":t["title"],"url":t["url"]};proof={};error=None
            try:
                permitted(t["url"],self.session.domains,self.session.spec.get("includeRoutes",[]),self.session.spec.get("excludeRoutes",[]))
                await self.session.navigate(t["url"])
                if not enrich(data,proof,self.session.page.url,await self.session.page.content()):
                    error="ORIGINAL_VACANCY_NOT_CONFIRMED"
            except RobotFailure as e:
                if e.code in ("HUMAN_INTERVENTION_REQUIRED","PRIVATE_DESTINATION_BLOCKED","DNS_UNAVAILABLE","SOURCE_UNAUTHORIZED","LEASE_LOST"): raise
                error=e.code
            except Exception:
                error="DETAIL_PAGE_UNAVAILABLE"
            data["_provenance"]=proof
            result=await self.emit(t["id"],data,error)
            state=result.get("status","unresolved")
            self.progress[state]=int(self.progress.get(state,0))+1
            self.progress["records"]=i+1
            self.checkpoint.update(recoveryIndex=i+1,elapsedSeconds=self.prior+time.monotonic()-self.started)
            await self.persist(force=True)
            if self.stop_state: raise RobotFailure("OPERATOR_CONTROL",self.stop_state)
            await asyncio.sleep(self.controls["paceMs"]/1000)
        return {"assertionsPassed":False}
