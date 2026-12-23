# Steps to Deploy

RPG Sage is hosted in AWS.
Stable, Beta, and Dev currently share an AWS EC2.
Dev is rarely running in AWS, as it is mostly used locally for testing and debugging.
After heavy changes I will deploy and run Dev in AWS as a smoketest before cutting a release for Beta.
The Map server is running in a separate instance adjacent to the Bot instance.
Docker is used as an additional smoke test to ensure that the code runs in an amazon linux container identical to the live one; i only ever run the Dev bot in Docker.

# PM2 Deploy


## Docker


### Container

If you want a fresh container:
```
docker compose down
docker compose up -d
pm2 deploy ecosystem.config.cjs docker setup
```

As a PNPM package script:
```
pnpm docker:setup
```

If your image is old (or you just want a fresh one):
```
docker compose down
docker image rm rpg-sage-mono
docker compose up -d
pm2 deploy ecosystem.config.cjs docker setup
```

As a PNPM package script:
```
pnpm docker:setup::fresh
```


### Deploy

If your container is already setup, you can simply redo the docker setup step.

Use PM2 Deploy:
```
pm2 deploy ecosystem.config.cjs docker setup
```

As a PNPM package script:
```
pnpm deploy:docker
```


### Start / Stop

Two PNPM package scripts are available to simplify the start/stop steps.
The start script includes the deploy step to make sure the code is latest.

```
pnpm docker:start
pnpm docker:stop
```


## AWS

@TODO
