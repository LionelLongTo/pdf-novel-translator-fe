# Stage 1: Build React app
FROM node:18-alpine AS builder

WORKDIR /app

# Copy file package.json và package-lock.json để cài đặt dependencies trước
COPY package*.json ./

# Cài đặt dependencies (sử dụng npm ci để cài đặt sạch và nhanh)
RUN npm ci

# Sao chép toàn bộ mã nguồn Frontend vào container
COPY . .

# Khai báo build-time argument cho API URL (cho phép cấu hình động khi build)
ARG VITE_API_URL=http://localhost:8000/api
ENV VITE_API_URL=$VITE_API_URL

# Build ứng dụng sang thư mục dist
RUN npm run build

# Stage 2: Serve ứng dụng tĩnh bằng Nginx
FROM nginx:alpine

# Sao chép thư mục dist đã build sang thư mục phân phối của Nginx
COPY --from=builder /app/dist /usr/share/nginx/html

# Tạo cấu hình Nginx hỗ trợ Single Page Application routing (tránh lỗi 404 khi F5)
RUN echo 'server { \
    listen 80; \
    location / { \
        root /usr/share/nginx/html; \
        index index.html index.htm; \
        try_files $uri $uri/ /index.html; \
    } \
}' > /etc/nginx/conf.d/default.conf

# Mở cổng 80 của container
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
