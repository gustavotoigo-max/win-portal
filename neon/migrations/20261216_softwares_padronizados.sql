-- Registra no servidor de licenças (NPAPcore) os softwares padronizados que passam a ser vendidos no site.
-- O id é o mesmo de lib/products.js. Rodar uma vez no console do Neon; pode ser repetido sem efeito colateral.
-- Só acrescenta linhas: não altera produtos nem licenças existentes.

insert into npap.product (id, name) values
  ('nexodvr', 'NexoDVR'),
  ('nexovideo', 'NexoVideo'),
  ('supercopy', 'SuperCopy'),
  ('hexcompare', 'HexCompare'),
  ('gerador-de-listagem', 'Gerador de Listagem'),
  ('driveflow', 'DriveFlow')
on conflict do nothing;

-- Conferência: deve listar os seis.
select id, name, active from npap.product
 where id in ('nexodvr', 'nexovideo', 'supercopy', 'hexcompare', 'gerador-de-listagem', 'driveflow')
 order by id;
