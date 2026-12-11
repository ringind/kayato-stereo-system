#!/bin/bash
# CPU time of every process of the running app over 20 s, in % of one core (NFR-4 / check P-6).
pids=$(pgrep -f "KAYATO Stereo System.app" | paste -sd, -)
if [ -z "$pids" ]; then echo "App is not running"; exit 1; fi
# cputime of each process in seconds ("[[dd-]hh:]mm:ss.cc")
snap() { ps -o pid=,time= -p "$pids" | awk '{ t=$2; d=0; if (index(t,"-")) { split(t,x,"-"); d=x[1]; t=x[2] } n=split(t,a,":"); s=0; for(i=1;i<=n;i++) s=s*60+a[i]; print $1, s+d*86400 }'; }
before=$(snap); sleep 20; after=$(snap)
awk 'NR==FNR { b[$1]=$2; next } ($1 in b) { d=($2-b[$1])/20*100; tot+=d; cmd="ps -o command= -p " $1; cmd | getline c; close(cmd);
  n="main"; if (match(c, /--type=[a-z-]+/)) n=substr(c, RSTART, RLENGTH); if (match(c, /utility-sub-type=[A-Za-z.]+/)) n=substr(c, RSTART, RLENGTH);
  printf "%-40s %5.1f%%\n", n, d } END { printf "%-40s %5.1f%%\n", "total", tot }' <(echo "$before") <(echo "$after")
