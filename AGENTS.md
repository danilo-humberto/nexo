# Nexo

O Nexo é o nosso CRM, construído sobre o Twenty. Usamos a base do Twenty para adaptar a criação e a gestão de registros aos fluxos de trabalho da equipe.

O Nexo já tem identidade própria, com nome, logo e favicon, e formulários condicionais que exibem campos conforme os dados preenchidos durante a criação de registros.

## Entrega e validação local

- Só considere uma implementação concluída depois de aplicá-la e validar o fluxo alterado no Nexo local em execução. Se algo impedir a validação, informe o bloqueio e o que falta testar.
- Para acompanhar mudanças na interface, use o Vite em http://localhost:3002 com atualização automática (Hot Reload) e a API do Docker em http://localhost:3001. A prévia do Vite é independente da versão compilada.
- Neste computador o Docker Desktop é aberto manualmente. O serviço `vite` do projeto `nexo-local` inicia com o Docker e acompanha os arquivos da interface no Windows. Evite iniciar outro Vite na porta 3002. Se o serviço estiver ausente ou parado, com o Docker aberto execute `& "$env:LOCALAPPDATA\Nexo\nexo-local\Start-NexoDev.ps1"`. Confira a porta 3002 e a atualização automática.
- Ao finalizar, atualize os serviços afetados no Docker local e confirme a alteração em http://localhost:3001. Confira a saúde dos serviços, a versão servida e o comportamento da tela ou da API. Informe os endereços e as verificações realizadas.
- Preserve os volumes, os dados, as credenciais e as personalizações locais. Consulte o Compose em `%LOCALAPPDATA%\Nexo\nexo-local\compose.yaml` e mantenha uma forma de voltar à versão anterior.
