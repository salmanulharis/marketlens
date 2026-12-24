FROM python:3.13-slim
WORKDIR /importer
COPY importer/pyproject.toml ./
COPY importer/marketlens_importer ./marketlens_importer
RUN pip install --no-cache-dir .
COPY data /data
USER nobody
CMD ["python", "-m", "marketlens_importer", "/data/mini_morning_brief_sample_data.csv"]
