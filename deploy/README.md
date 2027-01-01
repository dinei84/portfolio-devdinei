# Site no Google Cloud

Uma máquina Ubuntu com três contêineres: Caddy (HTTPS automático), o site e o PostgreSQL. Só o Caddy recebe conexões da internet.

## Custo

Preços consultados em dezembro de 2026. Confira na tela de criação antes de confirmar.

| Item                                                               | Por mês                                               |
| ------------------------------------------------------------------ | ----------------------------------------------------- |
| `e2-micro` em `us-east1`, `us-central1` ou `us-west1`, disco 30 GB | Grátis, uma por conta, com disco **padrão**           |
| Endereço IPv4 em uso                                               | US$ 0,005 por hora, cerca de US$ 3,65                 |
| Tráfego de saída                                                   | 1 GB grátis; o que passar é cobrado                   |
| `e2-micro` em São Paulo                                            | Cerca de US$ 9,70, mais disco e IPv4 (fora do grátis) |

**Antes de tudo, crie um alerta de orçamento** (Faturamento → Orçamentos e alertas), por exemplo de US$ 10. Ele avisa, mas não interrompe a cobrança.

## 1. Publicar a imagem

O servidor não compila o site: baixa a imagem pronta, publicada pela CI quando algo entra na `main`.

1. Leve a `release` para a `main` por PR e espere a CI terminar.
2. No GitHub, abra o pacote `portfolio-devdinei` (perfil → Packages) → Package settings → **Change visibility → Public**. Só na primeira vez. A imagem não tem segredos.

## 2. Criar a máquina

Em Compute Engine → Instâncias de VM → Criar:

- Região `us-east1`, tipo **e2-micro**
- Disco de inicialização: **Ubuntu 24.04 LTS (x86/64)**, disco permanente **padrão**, 30 GB
- Firewall: permitir tráfego **HTTP** e **HTTPS**

Depois, em Rede VPC → Endereços IP, promova o IP externo da máquina a **estático**. Se um dia apagar a máquina, libere o IP: parado, ele custa o dobro.

## 3. Domínio e e-mail

- No Registro.br (ou onde comprou), crie um registro **A** apontando para o IP. O certificado só sai depois que isso funcionar.
- No Resend, em Domains, adicione o domínio e crie os registros DNS que ele mostrar.

Para testar antes de ter domínio, use o IP com traços e `.sslip.io` (ex.: `34-1-2-3.sslip.io`) e `MAIL_FROM=onboarding@resend.dev`, que só entrega no e-mail da sua conta do Resend.

## 4. Instalar

Na lista de instâncias, clique em **SSH** e rode:

```bash
git clone https://github.com/dinei84/portfolio-devdinei.git
cd portfolio-devdinei
sudo deploy/instalar.sh
sudo nano deploy/.env
sudo deploy/atualizar.sh
```

No `nano`, preencha `DOMINIO`, `SMTP_URL`, `MAIL_FROM` e `ANTHROPIC_API_KEY`. Salve com Ctrl+O, Enter, e saia com Ctrl+X. Não mexa em `AUTH_SECRET` nem `POSTGRES_PASSWORD`. Crie chaves novas do Resend e da API da Claude só para o servidor: se uma vazar, você troca sem parar a outra.

Crie o seu acesso ao painel:

```bash
cd deploy && sudo docker compose exec site node scripts/admin.mjs senha
```

## Dia a dia

Na pasta `portfolio-devdinei`:

- **Nova versão**, depois que a CI da `main` terminar: `git pull && sudo deploy/atualizar.sh`. Faz backup, migra o banco e troca o site. Se a migração falhar, a versão atual continua no ar.
- **Ver erros:** `cd deploy && sudo docker compose logs site --tail 50`
- **Sistema:** `sudo apt update && sudo apt upgrade` uma vez por mês, e `sudo reboot` quando ele pedir. Os contêineres voltam sozinhos.

## Backup

`deploy/backup.sh` roda todo dia e guarda 14 dias em `deploy/backups`. O comando de restauração está no começo do arquivo. Essas cópias ficam no mesmo disco: crie também um **agendamento de snapshots** no Compute Engine (Snapshots → Programações), que é cobrado por GB, ou baixe uma cópia de vez em quando.
