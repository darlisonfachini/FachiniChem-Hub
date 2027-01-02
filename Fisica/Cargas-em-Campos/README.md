# Cargas em Campos Elétricos e Magnéticos

Que caminho a partícula faz, e como isso vira um aparelho. Parte do FachiniChem Hub.

## Como usar

Abra `index.html` com dois cliques. Não precisa de internet.

- **Espectrômetro de massas** (abre com a página): os isótopos naturais de 22 elementos dão meia volta em B e formam o espectro na placa.
- **Livre:** uma partícula em campos uniformes. Dá reta, círculo, hélice, parábola ou cicloide, e a conta diz por quê. Arraste a ponta de v₀, de B ou de E para mudar a direção.
- **Seletor de velocidades:** um leque de sete velocidades; só passa v = E/B.
- **Cíclotron:** a energia cresce a cada passagem pelo vão. O controle de frequência tira a partícula do passo.
- **Efeito Hall:** o sinal da tensão diz quem carrega a corrente.
- **Fio e espira:** força, torque e energia contra o ângulo. Com o comutador, a espira vira um motor.

**Lançar** começa do zero. No Livre e no espectrômetro, até cinco rastros convivem, para comparar. A régua avança e volta o tempo. Clique em uma peça, ou de novo no experimento, para abrir a ficha.

Os valores aceitam vírgula e prefixo: `2,5`, `10 kV`, `0,5 T`. As teclas estão no quadro Ajuda da página.

**Arquivos:** imagem do palco em 2× e CSV de cada experimento.

## Limites

- Campos uniformes em cada região. B de 1 µT a 20 T; E até 10 MV/m; massas do elétron a 300 u; carga de −3e a +3e.
- Sem relatividade: a página avisa acima de 0,1 da velocidade da luz e recusa acima de 0,3.
- No cíclotron, até 2900 voltas.
- Sem WebGL, a página mostra a vista de cima, com os mesmos números.

## Testes

Abra `testes/testes.html`: deve mostrar 0 falhas.

## Fontes e licenças

- Teoria: força de Lorentz e aplicações, como em um curso usual de Física 3. O caminho vem de fórmula exata, sem integração passo a passo.
- Constantes: CODATA 2022. Isótopos: NUBASE2020, em `js/dados.js`.
- Three.js 0.188.0, licença MIT, em `js/bibliotecas/`.
- Fonte IBM Plex Sans, licença SIL Open Font License 1.1, em `visual/LICENCA-IBM-Plex.txt`.
