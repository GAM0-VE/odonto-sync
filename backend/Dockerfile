# Imagen base oficial de Python 3.12 ligera
FROM python:3.12-slim

# Evita archivos .pyc y habilita salida de logs en tiempo real
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Instalamos fuentes DejaVu para soporte Unicode completo (tildes, ñ y viñetas) en fpdf2
RUN apt-get update && apt-get install -y --no-install-recommends fonts-dejavu-core && rm -rf /var/lib/apt/lists/*

# Copiamos e instalamos primero las dependencias para aprovechar caché de Docker
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiamos el resto del código del backend
COPY . .

# Exponemos el puerto 8000
EXPOSE 8000

# Arrancamos el servidor Uvicorn con recarga automática
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--reload"]
