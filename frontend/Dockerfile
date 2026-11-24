# Imagen base oficial de Node.js 22 Alpine
FROM node:22-alpine

# Directorio de trabajo dentro del contenedor
WORKDIR /app

# Copiamos los manifiestos de dependencias para aprovechar caché de Docker
COPY package*.json ./

# Instalamos las dependencias dentro del entorno Linux del contenedor
RUN npm install

# Copiamos el resto de archivos del frontend
COPY . .

# Exponemos el puerto estándar de Vite
EXPOSE 5173

# Ejecutamos Vite exponiéndolo fuera del contenedor
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
