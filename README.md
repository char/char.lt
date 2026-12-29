# char.lt

- Website (portfolio + blog) generated with [avril](https://avril.land/)
- Syntax highlighting via [glisten](https://git.t4t.associates/char/glisten)
- nginx configs generated via [ngx](https://git.lavender.software/char/ngx)
- Shortener backend written with Axum

## Setup

Requires `avril`, plus `nix` to build glisten the first time.

```shell
$ # build into public/:
$ avril task build
$ # preview on localhost:8080 & rebuild on changes:
$ avril task serve
$ # generate nginx config:
$ avril task ngx
$ # start nginx:
$ nginx -p nginx -c nginx.conf
$ # reload nginx:
$ nginx -p nginx -c nginx.conf -s reload
```
