import { server } from "./app.mjs";

server.listen(Number(process.env.PORT || 3000), "127.0.0.1");
