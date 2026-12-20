const html="<html>\n    <head>\n        <meta http-equiv=\"Content-Type\" content=\"text/html; charset=UTF-8\">\n    </head>\n    <body>Verification: a9c6ba4b4f8f966b</body>\n</html>\n";
export function GET(){return new Response(html,{headers:{"Content-Type":"text/html; charset=UTF-8","Cache-Control":"no-store"}});}
export function HEAD(){return new Response(null,{headers:{"Content-Type":"text/html; charset=UTF-8","Cache-Control":"no-store"}});}
