
# syntax=docker/dockerfile:1

# ==========================================
# Etapa 1: Build do frontend
# ==========================================
FROM node:26-alpine AS build

WORKDIR /app

# Instala as dependências
COPY package.json package-lock.json ./
RUN npm ci

# Copia o código-fonte
COPY . .

# URL da API opcional durante o build
ARG VITE_API_URL=""
ENV VITE_API_URL=${VITE_API_URL}

# Gera os arquivos de produção
RUN npm run build


# ==========================================
# Etapa 2: Servidor Nginx
# ==========================================
FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

# Configuração do Nginx
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf

# Script para gerar config.js em runtime
COPY --chmod=755 docker/40-config.sh /docker-entrypoint.d/40-config.sh

# Copia os arquivos compilados
COPY --from=build --chown=nginx:nginx /app/dist /usr/share/nginx/html

# Configuração temporária de permissões
USER root

RUN chown nginx:nginx /usr/share/nginx/html \
  && chmod 755 /usr/share/nginx/html

# O Nginx continuará executando sem privilégios
USER nginx

# Porta utilizada pelo Nginx
EXPOSE 8080

# Verificação de saúde
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s \
  CMD wget -qO- http://127.0.0.1:8080/healthz >/dev/null || exit 1
