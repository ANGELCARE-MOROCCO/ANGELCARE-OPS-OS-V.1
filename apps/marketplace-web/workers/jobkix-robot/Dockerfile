FROM python:3.12-slim-bookworm
ARG SOURCE_REVISION=unknown
LABEL org.opencontainers.image.title="JobKix Supply Robot" org.opencontainers.image.revision=$SOURCE_REVISION
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PLAYWRIGHT_BROWSERS_PATH=/opt/browsers JOBKIX_ROBOT_DATA=/data XDG_CACHE_HOME=/tmp/jobkix-cache XDG_CONFIG_HOME=/tmp/jobkix-config
WORKDIR /worker
COPY apps/marketplace-web/workers/jobkix-robot/requirements.txt apps/marketplace-web/workers/jobkix-robot/constraints.txt ./
RUN pip install --no-cache-dir -c constraints.txt -r requirements.txt && python -m patchright install --with-deps chromium && useradd --uid 10001 --create-home jobkix && mkdir /data && chown jobkix:jobkix /data && chmod -R a+rX /opt/browsers
COPY apps/marketplace-web/workers/jobkix-robot/robot ./robot
COPY apps/marketplace-web/angelcare-marketplace/jobkix/supply/robot/registry.json apps/marketplace-web/angelcare-marketplace/jobkix/supply/robot/recipe.cjs apps/marketplace-web/angelcare-marketplace/jobkix/supply/robot/validate.cjs ./robot/shared/
USER 10001:10001
EXPOSE 8765
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 CMD python -c "import urllib.request;urllib.request.urlopen('http://127.0.0.1:8765/health',timeout=3)"
CMD ["uvicorn","robot.service:app","--host","0.0.0.0","--port","8765","--workers","1","--no-access-log","--limit-concurrency","256","--timeout-graceful-shutdown","30"]
