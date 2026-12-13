انتقل إلى المحتوى
hsnsamy12-arch
تطبيق إنجاز
التنقل في المستودع
شفرة
مشاكل
طلبات السحب
تطبيق بناء Engaz لنظام Android APK
مسح محتوى ملف main.jsx #39
التعليقات التوضيحية
خطأ واحد
يبني
فشل الآنفي 13 ثانية
1s
1s
0s
0s
7s
1s
Run npm run build

> engaz-app@1.0.0 build
> vite build

vite v6.4.6 building for production...
✓ 0 modules transformed.
✗ Build failed in 32ms
error during build:
[vite:build-html] Transform failed with 1 error:
/home/runner/work/engaz-app/engaz-app/main.jsx:1:9: ERROR: Expected ";" but found "—"
file: /home/runner/work/engaz-app/engaz-app/main.jsx:1:9 (/home/runner/work/engaz-app/engaz-app/index.html)

Expected ";" but found "—"
1  |  main.jsx — https://github.com/hsnsamy12-arch/engaz-app
   |           ^
2  |  

    at failureErrorWithLog (/home/runner/work/engaz-app/engaz-app/node_modules/esbuild/lib/main.js:1467:15)
    at /home/runner/work/engaz-app/engaz-app/node_modules/esbuild/lib/main.js:736:50
    at responseCallbacks.<computed> (/home/runner/work/engaz-app/engaz-app/node_modules/esbuild/lib/main.js:603:9)
    at handleIncomingPacket (/home/runner/work/engaz-app/engaz-app/node_modules/esbuild/lib/main.js:658:12)
    at Socket.readFromStdout (/home/runner/work/engaz-app/engaz-app/node_modules/esbuild/lib/main.js:581:7)
    at Socket.emit (node:events:519:28)
    at addChunk (node:internal/streams/readable:561:12)
    at readableAddChunkPushByteMode (node:internal/streams/readable:512:3)
    at Readable.push (node:internal/streams/readable:392:5)
    at Pipe.onStreamRead (node:internal/stream_base_commons:189:23)
Error: Process completed with exit code 1.
0s
0s
0s
0s
0s
0s
0s
0s
0s
