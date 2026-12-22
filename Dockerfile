# Use a base image with SSH installed (you can choose a different base image if needed)
FROM amazonlinux:2023

RUN yum update

# includes git and gcc
RUN yum groupinstall -y "Development Tools"

# in case you need to edit files
RUN yum install -y vim

# some build scripts use "find"
RUN yum install -y findutils

# Install SSH server (sudo lets ec2-user run the post-deploy ownership self-heal)
RUN yum install -y openssh-server sudo
RUN ssh-keygen -t rsa -f /etc/ssh/ssh_host_rsa_key

# install node/npm/pnpm and pm2
RUN curl -fsSL https://rpm.nodesource.com/setup_24.x | bash - && yum install -y nodejs
RUN npm install -g pnpm@12.30.1 pm2

# ensure rpg-sage folder exists
RUN mkdir /rpg-sage

# ensure base bot folder exists
RUN mkdir -p /rpg-sage/bot/config

# ensure deploy folder exists
RUN mkdir -p /rpg-sage/bot/docker/source

# ensure data folder / tree exists
RUN mkdir -p /rpg-sage/data/cache/pdf

RUN mkdir -p /rpg-sage/data/foundry

RUN mkdir -p /rpg-sage/data/pf2e/dist

RUN mkdir -p /rpg-sage/data/sage/bots
RUN mkdir -p /rpg-sage/data/sage/characters
RUN mkdir -p /rpg-sage/data/sage/dice
RUN mkdir -p /rpg-sage/data/sage/e20
RUN mkdir -p /rpg-sage/data/sage/games
RUN mkdir -p /rpg-sage/data/sage/heph
RUN mkdir -p /rpg-sage/data/sage/maps
RUN mkdir -p /rpg-sage/data/sage/messages/2026
RUN mkdir -p /rpg-sage/data/sage/pb2e
RUN mkdir -p /rpg-sage/data/sage/servers
RUN mkdir -p /rpg-sage/data/sage/users

RUN mkdir -p /rpg-sage/data/slash

# Add ec2-user
RUN adduser ec2-user
RUN usermod -aG wheel ec2-user

# make ec2-user owner of /rpg-sage so that pm2 deploy can function
RUN chown -R ec2-user /rpg-sage

# do initial clone as ec2-user to enable pm2 deploy to work
USER ec2-user
RUN git clone https://github.com/rpg-sage-creative/rpg-sage.git /rpg-sage/bot/docker/source
RUN cd /rpg-sage/bot/docker/source && pnpm build:fresh

# return to root to finish
USER root

# allow root (container default user for sshd) to run git in the ec2-user-owned repo
RUN git config --system --add safe.directory /rpg-sage/bot/docker/source

# let ec2-user repair ownership of the deploy tree without a password, so
# post-deploy can self-heal files a stray root exec left behind
RUN echo "ec2-user ALL=(root) NOPASSWD: /bin/chown" > /etc/sudoers.d/ec2-user-chown && chmod 440 /etc/sudoers.d/ec2-user-chown

# entrypoint restores ec2-user ownership of the deploy tree on container start,
# so a stray root exec can't wedge deploys after a restart. Generated inline so
# the script lives only in the image, not in git. The post-deploy self-heal
# (sudo chown) covers pollution mid-run; this covers leftovers from before a restart.
RUN printf '%s\n' '#!/bin/sh' 'chown -R ec2-user /rpg-sage/bot' 'exec "$@"' > /entrypoint.sh && chmod +x /entrypoint.sh

# SSH port (optional, change if needed)
EXPOSE 22

# Start SSH service
ENTRYPOINT ["/entrypoint.sh"]
CMD ["/usr/sbin/sshd", "-D"]