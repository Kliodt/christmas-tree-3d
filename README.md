# Christmas tree 3d

3d Christmas tree frontend for [picture bot](https://github.com/Kliodt/picture-bot) where people can send their photos or stickers to the bot and they become Christmas tree toys.

## HTTPS deployment

Point the domain to the server and allow inbound TCP ports 80 and 443. Copy `.env.example` to `.env` if needed and set `TREE_DOMAIN` to a hostname such as `tree.example.org`. Set `VITE_API_BASE_URL` to the existing bot API URL accessible from the browser. A public HTTPS page needs an HTTPS API URL to avoid mixed content errors.

```sh
docker compose up -d --build
docker compose logs -f caddy
```

Open `https://tree.example.org/?panorama&hideUI` with your domain. Caddy serves only the tree and stores certificates in the `caddy_data` volume. The Node.js port is internal to Compose.

![alt text](assets/README/1798387249202_image.png)

![alt text](assets/README/1798387428275_image.png)


Features:
- day-night change
- multiple scenes
- lights, that actually beautiful
- camera movement
- hideUI
- and other

*Made with AI (if not obvious) in around 8 hours*
