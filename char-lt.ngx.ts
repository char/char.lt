#!/usr/bin/env -S avril run

import ngx from "https://char.lt/ngx/v0.1/ngx.ts";
import { outDir } from "#/build/out-dir.ts";

const commonConfig = (base: string, site: string, backend: string) => [
  ["error_page 404 /404.html"],

  ngx("location /", [
    `root ${base}/${site}`,
    "try_files $uri $uri/index.html @backend",
    ngx("location ~ /\\.git", ["deny all"]),
  ]),
  ngx("location @backend", [
    `proxy_pass ${backend}`,
    "proxy_intercept_errors on",
    "recursive_error_pages on",
    "error_page 404 = @misc",
  ]),
  ngx("location @misc", [
    `root ${base}/misc`,
    "try_files $uri $uri/index.html =404",
  ]),
];

export const config = ngx("server", [
  ["server_name char.lt", ...ngx.listen(), ...ngx.letsEncrypt("char.lt")],
  ...commonConfig("/srv/www/char.lt", "public", "http://127.0.0.6:8000"),
]);
export const path = "char-lt.conf";

export const devConfig = ngx("server", [
  [
    "server_name char.lt",
    ...["8000", "[::]:8000"].map((x) => `listen ${x} default_server`),
  ],
  ...commonConfig("..", outDir, "http://127.0.0.1:3001"),
  [
    "add_header Cache-Control no-store",
    "if_modified_since off",
    "expires off",
    "etag off",
  ],
]);

if (import.meta.main) {
  console.log(config.build());
}
