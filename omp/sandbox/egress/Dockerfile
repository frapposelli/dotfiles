# The sandbox's only way out: forwards egress:4000 to the host's auth gateway and proxies HTTP(S) to allowlisted hosts.
FROM alpine:3.22
RUN apk add --no-cache tinyproxy socat
COPY tinyproxy.conf /etc/tinyproxy/tinyproxy.conf
COPY start.sh /usr/local/bin/osb-egress
USER nobody
ENTRYPOINT ["/usr/local/bin/osb-egress"]
