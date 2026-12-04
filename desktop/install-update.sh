#!/bin/bash
set -euo pipefail
export PATH=/usr/sbin:/usr/bin:/sbin:/bin
export DEBIAN_FRONTEND=noninteractive
umask 077

[[ $EUID = 0 && $# = 2 && $1 =~ ^[0-9]+\.[0-9]+\.[0-9]+$ && $2 =~ ^[a-f0-9]{64}$ ]]
version=$1
digest=$2
architecture=$(dpkg --print-architecture)
installed=$(dpkg-query -W -f='${Status}\t${Version}' inkbench)
[[ $installed == $'install ok installed\t'* ]]
dpkg --compare-versions "$version" gt "${installed#*$'\t'}"

staging=$(mktemp -d /var/tmp/inkbench-update.XXXXXXXX)
trap 'rm -rf -- "$staging"' EXIT
chmod 0755 "$staging"
package="$staging/inkbench_${version}_${architecture}.deb"
cat > "$package"
printf '%s  %s\n' "$digest" "$package" | sha256sum --check --status
[[ $(dpkg-deb -f "$package" Package) == inkbench ]]
[[ $(dpkg-deb -f "$package" Version) == "$version" ]]
[[ $(dpkg-deb -f "$package" Architecture) == "$architecture" ]]
chmod 0644 "$package"
apt-get install --yes --only-upgrade --no-remove "$package" < /dev/null
[[ $(dpkg-query -W -f='${Status}\t${Version}' inkbench) == $'install ok installed\t'"$version" ]]
