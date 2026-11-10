-- Papéis novos ficam numa migração própria: um valor de enum só pode ser
-- usado depois que a transação que o criou termina.
alter type papel add value if not exists 'isg_comercial';
alter type papel add value if not exists 'isg_operacao';
alter type papel add value if not exists 'isg_financeiro';
alter type papel add value if not exists 'parceiro_comercial';
alter type papel add value if not exists 'cliente_financeiro';
