# Nexo no Docker local

Este Compose recria o projeto existente `nexo-local` em http://localhost:3001. Ele usa a configuração base de `../docker-compose.yml` e mantém a porta acessível somente neste computador.

Antes de recriar, confirme que o Docker tem as imagens definidas em `config/complete-brand.compose.yaml` e os volumes externos `nexo-local_db-data`, `nexo-local_server-local-data` e `nexo-local_redis-data`. Eles guardam os bancos, os anexos e as filas. Se algum volume estiver ausente, recupere os dados antes de iniciar o projeto.

O serviço `vite` usa a imagem local `nexo-complete-brand-frontend:local` e requer `packages/twenty-shared/dist` compilado. Ao abrir o Docker Desktop, os contêineres existentes voltam a iniciar. A interface de desenvolvimento em http://localhost:3002 usa os mesmos dados do Nexo da porta 3001. O Vite verifica os arquivos carregados a cada 2,5 segundos para detectar edições feitas no Windows. O primeiro carregamento pode levar alguns minutos.

Na raiz do repositório, indique o caminho absoluto do arquivo privado de configuração e valide o Compose pelo PowerShell.

```powershell
$env:NEXO_RUNTIME_ENV = Join-Path $env:LOCALAPPDATA 'Nexo\nexo-local\config\runtime.env'
$compose = 'packages/twenty-docker/nexo-local/compose.yaml'
docker compose -f $compose config --quiet
docker compose -f $compose ps
```

O arquivo `runtime.env` contém as credenciais e a chave original da aplicação. Mantenha-o fora do Git. A saída de `config` sem `--quiet` pode revelar esses valores.

Para recriar os cinco contêineres, faça uma cópia de segurança atual e reserve alguns minutos de indisponibilidade. O servidor executa as migrações antes de iniciar o serviço de tarefas.

```powershell
docker compose -f $compose up -d --force-recreate --pull never --wait --wait-timeout 1050
```

Confira o [formulário de abertura](http://localhost:3001/chamados/novo) e um chamado existente com anexo após a recriação.

## Inicialização do servidor

Ao reabrir o Docker Desktop, os serviços podem iniciar em paralelo. O script `config/wait-for-postgres.sh` verifica a conexão do Nexo e aguarda o PostgreSQL aceitar gravações antes de iniciar as migrações. Se a conexão falhar ou estiver em modo somente leitura, ele tenta novamente após dois segundos. Se a espera persistir, confira os registros do servidor e do banco com `docker compose -f $compose logs --tail 30 server db`.

Ao trocar a imagem do servidor, confirme se ela mantém o cliente `psql`, o inicializador `/app/entrypoint.sh` e o comando `node dist/main`.
