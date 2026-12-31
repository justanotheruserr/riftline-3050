FROM python:3.13-slim
WORKDIR /game
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1 PORT=3050
COPY LAN.py Play.html index.html viewer.js roster.js ./
COPY RTS/ RTS/
COPY vendor/three-r180.js vendor/LICENSE.txt vendor/
COPY GLB/ GLB/
COPY Views/ Views/
COPY Blender/ Blender/
COPY Studio/*.png Studio/
USER 65532:65532
EXPOSE 3050
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["python", "-c", "import os, urllib.request; urllib.request.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/healthz',timeout=3).close()"]
CMD ["python", "LAN.py", "--hosted"]
