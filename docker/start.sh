#!/bin/sh
# Container entrypoint. Writes the Nginx real-client-address settings for TRUSTED_PROXY_RANGES
# and then runs the given command (supervisord).
#
#   docker   (default) Accept X-Forwarded-For from a direct peer on a Docker network of this
#            container, and only the last entry: the address that peer saw itself. A visitor can
#            put anything in the header, but cannot change the entry the proxy adds after it. A
#            proxy on the same host comes in through that network; another machine that calls the
#            published port keeps its own address and cannot choose which one is recorded.
#   private  The same for a direct peer with any private address: for a proxy on another machine.
#   none     Ignore the header. Behind a proxy all visitors then share one rate limit.
#   a list   Addresses or CIDR ranges of your proxies, separated by commas or spaces. Entries that
#            are listed proxies themselves are skipped, so a chain of proxies works too.
set -euf

output=${TRUSTED_PROXY_CONFIG:-/tmp/infrabinder-trusted-proxies.conf}
ranges=$(printf '%s' "${TRUSTED_PROXY_RANGES:-docker}" | tr ',\n\t' '   ')
recursive=on
case "$ranges" in
  none) ranges= ;;
  docker)
    # The networks this container is attached to, without link-local and multicast ranges.
    ranges=$({ ip route show; ip -6 route show; } 2>/dev/null | awk '$2 == "dev" && $1 !~ /^(default|fe80|ff)/ { print $1 }' | tr '\n' ' ')
    recursive=off
    ;;
  private)
    ranges='10.0.0.0/8 172.16.0.0/12 192.168.0.0/16 fc00::/7'
    recursive=off
    ;;
esac

{
  echo 'real_ip_header X-Forwarded-For;'
  echo "real_ip_recursive $recursive;"
  for range in $ranges; do
    case "$range" in
      */0 | *[!0-9A-Fa-f.:/]*)
        echo "TRUSTED_PROXY_RANGES must be docker, private, none or a list of proxy addresses; not: $range" >&2
        exit 1
        ;;
    esac
    echo "set_real_ip_from $range;"
  done
} > "$output"

exec "$@"
