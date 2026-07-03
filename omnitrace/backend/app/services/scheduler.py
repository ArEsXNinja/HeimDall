from apscheduler.schedulers.asyncio import AsyncIOScheduler
from app.core.logger import get_logger

logger = get_logger("heimdall.scheduler")

scheduler = AsyncIOScheduler()

async def dummy_scan_job():
    # Will be replaced with real diffing logic in Feature 2/3 iteration
    logger.info("Executing scheduled scan job...")

def start_scheduler():
    logger.info("Starting APScheduler...")
    scheduler.add_job(dummy_scan_job, 'interval', hours=24, id='daily_scan', replace_existing=True)
    scheduler.start()

def stop_scheduler():
    logger.info("Stopping APScheduler...")
    scheduler.shutdown()
