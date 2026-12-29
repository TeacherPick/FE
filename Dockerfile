FROM alpine/git AS backend
WORKDIR /src
RUN git clone --no-checkout https://github.com/TeacherPick/Backend.git . && git checkout --detach a73a838930dbfd4aeb4276edf4d7d2891f283729
COPY deploy/backend.patch /tmp/backend.patch
RUN git apply /tmp/backend.patch

FROM python:3.12-slim
WORKDIR /srv
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY --from=backend /src/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt && useradd --system --create-home teacherpick
COPY --from=backend /src/app app
COPY deploy/mysql-leaf.pem app/mysql-leaf.pem
COPY --from=backend /src/alembic alembic
COPY --from=backend /src/alembic.ini .
COPY deploy/server.py .
COPY index.html web/
COPY static web/static
USER teacherpick
CMD ["sh","-ec","python -m alembic upgrade head && exec python -m uvicorn server:app --host 0.0.0.0 --port ${PORT:-10000}"]
