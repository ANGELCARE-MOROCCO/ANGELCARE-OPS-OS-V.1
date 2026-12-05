import asyncio
from robot.recovery import RecoveryExecutor
from robot.contracts import DEFAULTS

def test_targeted_recovery_continues_and_saves_acknowledged_cursor():
    async def run():
        base="https://careers.company.org"
        class Page:
            url=""
            async def content(self):
                return '<h1>Nursery Teacher</h1><a href="/apply/1">Apply now</a>' if self.url.endswith("/1") else "<h1>Expired job</h1>"
        class Session:
            domains=["careers.company.org"];spec={}
            page=Page()
            async def navigate(self,url):self.page.url=url
        seen=[];saved=[]
        async def emit(id,data,error):
            seen.append((id,data,error))
            return {"status":"recovered" if not error else "unresolved"}
        async def save(checkpoint,progress):saved.append(dict(checkpoint))
        targets=[{"id":str(i),"title":"Nursery Teacher","url":base+"/jobs/"+str(i)} for i in (1,2)]
        ex=RecoveryExecutor(Session(),targets,{**DEFAULTS,"paceMs":0},{},save,emit)
        result=await ex.run()
        assert not result["assertionsPassed"]
        assert seen[0][1]["applyUrl"]==base+"/apply/1"
        assert seen[1][2]=="ORIGINAL_VACANCY_NOT_CONFIRMED"
        assert saved[-1]["recoveryIndex"]==2
        assert ex.progress["recovered"]==1 and ex.progress["unresolved"]==1
    asyncio.run(run())
