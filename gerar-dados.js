const fs = require('fs');
const path = require('path');

const config = {
    clientes:500,
    pedidos: 5000,
    meses: 24,
    defeitos : true,
    saida: path.join(__dirname, 'dados.json')
};

function mulberry32(seed) {
    return function() {
        seed|= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed^(seed>>>15),1 |seed);
        t = (t+ Math.imul(t^(t>>>7),61 | t)) ^ t;
        return ((t^(t>>>14)) >>> 0) / 4294967296;
    };
}

const rand = mulberry32(42);
const int = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const pick = (arr) => arr[int(0, arr.length - 1)];
const chance = (p) => rand() < p;
const semAcento = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const nomes = ['João', 'Maria', 'Pedro', 'Ana', 'Lucas', 'Julia', 'Gabriel', 'Beatriz', 'Rafael', 'Camila'];
const sobrenomes = ['Silva', 'Souza', 'Costa', 'Oliveira', 'Pereira', 'Lima', 'Gomes', 'Ribeiro', 'Almeida', 'Fernandes'];

const cidades = [
    { cidade: 'São Paulo' ,uf: 'SP',regiao: 'Sudeste'},
    { cidade: 'Rio de Janeiro' ,uf: 'RJ',regiao: 'Sudeste'},
    { cidade: 'Belo Horizonte' ,uf: 'MG',regiao: 'Sudeste'},
    { cidade: 'Curitiba' ,uf: 'PR',regiao: 'Sul'},
    { cidade: 'Porto Alegre' ,uf: 'RS',regiao: 'Sul'},
    { cidade: 'Salvador' ,uf: 'BA',regiao: 'Nordeste'},
    { cidade: 'Fortaleza' ,uf: 'CE',regiao: 'Nordeste'},
    { cidade: 'Recife' ,uf: 'PE',regiao: 'Nordeste'},
    { cidade: 'Brasília' ,uf: 'DF',regiao: 'Centro-Oeste'},
    { cidade: 'Manaus' ,uf: 'AM',regiao: 'Norte'}
];

const catalogo = {
  Ferramentas: [['Martelo', 49.9], ['Machado de Mão', 89.9], ['Pá', 59.9], ['Prego (kg)', 19.9]],
  Cimento: [['Cimento 50kg', 39.9], ['Argamassa 20kg', 24.9]],
};

const hoje = new Date();

const inicio = new Date(hoje.getFullYear(), hoje.getMonth() - config.meses + 1, 1);
const meses = Array.from({ length: config.meses }, (_, i) => new Date(inicio.getFullYear(),inicio.getMonth() + i, 1));
const sazional = [0.9, 0.8, 0.9, 1.0, 1.1, 1.0, 0.9, 0.9, 1.0, 1.1, 1.5, 1.9];
const pesosMes = meses.map((m, i) => sazional[m.getMonth()] * (1+ i * 0.03));
const somaPesos = pesosMes.reduce((a, b) => a + b, 0);

function mesAleatorio() {
    let r = rand() * somaPesos;
    for (let i = 0; i < pesosMes.length; i++) {
        r -= pesosMes[i];
        if (r <= 0) return meses[i];   
    }
    return meses[meses.length - 1];
}

function dataPedido() {
    const m = mesAleatorio();
    const ultimoDia = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate();
    const d = new Date(m.getFullYear(), m.getMonth(), int(1, ultimoDia));
    return d > hoje ? hoje : d;
}

const fmt = (d) => 
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const produtos = [];
let idProduto = 1;
for (const [categoria,lista] of Object.entries(catalogo)) {
    for (const [nome, preco] of lista) {
        produtos.push({produto_id: idProduto++,nome,categoria,preco})
    }
}

const clientes = [];
for (let i = 1; i <= config.clientes; i++) {
    const nome = pick(nomes);
    const sobrenome = pick(sobrenomes);
    const local = pick(cidades);
    const cadastro = new Date(inicio.getFullYear(), inicio.getMonth() - int(0, 12), int(1, 28));
    const cliente = {
        cliente_id: i,
        nome: `${nome} ${sobrenome}`,
        email: `${semAcento(nome)}.${semAcento(sobrenome)}@exemplo.com`.toLowerCase(),
        cidade: local.cidade,
        uf: local.uf,
        regiao: local.regiao,
        data_cadastro: fmt(cadastro),
    };

    if(config.defeitos) {
        if (chance(0.03)) cliente.email = "";
        if (chance(0.03)) cliente.cidade.toLowerCase();
    }
    clientes.push(cliente);
}

const pedidos = [];
const itens = [];
const formasPagamento = ['Cartão de Crédito', 'Boleto', 'Pix', 'Cartão de Débito'];

function statusPedido() {
    const r = rand();
  if (r < 0.86) return "Entregue";
  if (r < 0.93) return "Cancelado";
  if (r < 0.97) return "Devolvido";
  return "Em andamento";
}

for (let i = 1; i <= config.pedidos; i++) {
  pedidos.push({
    pedido_id: i,
    cliente_id: int(1, config.clientes),
    data_pedido: fmt(dataPedido()),
    status: statusPedido(),
    forma_pagamento: pick(formasPagamento),
  });

  const qtdItens = int(1, 4);
  const escolhidos = new Set();
  while (escolhidos.size < qtdItens) escolhidos.add(int(1, produtos.length));

  for (const produto_id of escolhidos) {
    const prod = produtos[produto_id - 1];
    const item = {
      pedido_id: i,
      produto_id,
      quantidade: pick([1, 1, 1, 2, 2, 3]),
      preco_unitario: prod.preco,
      desconto: pick([0, 0, 0, 0.05, 0.1]),
    };
    if (config.defeitos && chance(0.01)) item.quantidade = ""; // quantidade ausente
    itens.push(item);
  }
}


if (config.defeitos) {
  const dups = pedidos.filter(() => chance(0.01));
  pedidos.push(...dups);
}


function escapar(v) {
  if (v === null || v === undefined) return "";
  const s = String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function salvarCsv(arquivo, colunas, linhas) {
  const texto = [colunas.join(","), ...linhas.map((l) => colunas.map((c) => escapar(l[c])).join(","))].join("\n");
  fs.writeFileSync(path.join(config.saida, arquivo), "\uFEFF" + texto, "utf8"); // BOM p/ acentos
  console.log(`✔ ${arquivo} (${linhas.length} linhas)`);
}

fs.mkdirSync(config.saida, { recursive: true });
salvarCsv("clientes.csv", ["cliente_id", "nome", "email", "cidade", "uf", "regiao", "data_cadastro"], clientes);
salvarCsv("produtos.csv", ["produto_id", "nome", "categoria", "preco"], produtos);
salvarCsv("pedidos.csv", ["pedido_id", "cliente_id", "data_pedido", "status", "forma_pagamento"], pedidos);
salvarCsv("itens_pedido.csv", ["pedido_id", "produto_id", "quantidade", "preco_unitario", "desconto"], itens);
console.log(`\nPronto! Arquivos em: ${config.saida}`);