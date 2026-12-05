import asyncio
from robot.executor import Executor
from robot.contracts import DEFAULTS
from test_engine import recipe

def test_batched_acknowledgement_and_rejected_record_isolation():
    async def run():
        batches=[];saved=[]
        class Session: pass
        async def emit(items):
            batches.append(items)
            return {"accepted":len(items)-1,"duplicates":0}
        async def save(checkpoint,progress):
            saved.append(dict(checkpoint))
        executor=Executor(Session(),recipe(),{},DEFAULTS,emit=emit,save=save)
        executor.pending=[{"title":str(i)} for i in range(40)]
        await executor.persist(force=True)
        assert len(batches)==1 and len(batches[0])==40
        assert executor.record_count==39 and executor.rejected==1
        assert saved[0]["records"]==39 and saved[0]["rejectedRecords"]==1
        assert not executor.pending
        executor.pending=[{"title":"Next"},{"title":"Another"}]
        await executor.persist(force=True)
        assert executor.record_count==40 and executor.rejected==2
    asyncio.run(run())

def test_failed_ack_keeps_durable_checkpoint():
    async def run():
        class Session: pass
        async def emit(items): raise RuntimeError("transport failure")
        executor=Executor(Session(),recipe(),{},DEFAULTS,checkpoint={"records":10},emit=emit)
        executor.pending=[{"title":"Uncommitted"}]
        try: await executor.persist(force=True)
        except RuntimeError: pass
        else: raise AssertionError("Expected transport failure")
        assert executor.last_durable["records"]==10 and not executor.last_durable.get("loops")
        assert len(executor.pending)==1
    asyncio.run(run())
