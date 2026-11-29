# -*- coding: utf-8 -*-
"""Política editorial para os textos-base de Língua Portuguesa das provas originais.
REP  = reproduzir o texto (domínio público, institucional, licença livre ou texto da própria banca).
REF  = não reproduzir (direitos de terceiros): referência + resumo próprio.
SKIP = fragmento técnico sem conteúdo (numeração de linhas, cabeçalhos, folha de respostas).
"""

REP = {
    'PS2013-TX03': 'Monteiro Lobato, “A formiga boa” (Fábulas) — obra em domínio público.',
    'PS2014-TX01': 'Monteiro Lobato, “O circo de cavalinhos” (fragmentos) — obra em domínio público.',
    'PS2015-TX06': 'Wikipédia, verbete “Usina Hidrelétrica de Itaipu” — conteúdo sob licença CC BY-SA.',
    'PS2016-TX05': 'Monteiro Lobato, “Uma aventura puxa a outra” (O Minotauro) — obra em domínio público.',
    'PS2017-TX06': 'Lenda do folclore luso-brasileiro (domínio público), conforme adaptação da prova.',
    'PS2020-TX06': 'Conto popular português “O sapateiro pobre” — domínio público.',
    'PS2023-TX02': 'Texto institucional do Colégio Militar Tiradentes (Missão e Visão).',
    'PS2023-TX03': 'Monteiro Lobato, “O cavalo e o burro” (Fábulas) — obra em domínio público.',
    'PS2026-TX02': 'Texto narrativo sem indicação de fonte na prova (presumivelmente elaborado pela banca).',
}

SKIP = {'PS2026-TX10', 'PS2024-TX07'}

# id: (título/crédito, resumo próprio, tem_imagem)
REF = {
    'PS2013-TX01': ('Texto I – “A cigarra e a formiga” (versão da fábula; fonte não indicada na prova)',
        'Em pleno inverno, as formigas secam suas reservas de trigo molhadas pela chuva quando aparece uma cigarra faminta pedindo comida. '
        'Questionada sobre o que fez durante o verão, a cigarra admite que passou o tempo cantando; as formigas, zombando, sugerem que ela passe o inverno dançando '
        'e voltam ao trabalho. O texto termina com uma moral sobre a preguiça.', False),
    'PS2013-TX02': ('Texto II – tirinha em quadrinhos (imagem)',
        'Tirinha em quatro quadros na qual um personagem que continua trabalhando enquanto os amigos estão de férias se compara à formiga da fábula e, com humor, '
        'reclama de Esopo e dos demais autores de fábulas.', True),
    'PS2014-TX02': ('Texto 02 – tirinha de Laerte, “Suriá: a garota do circo” (Devir/Jacarandá, 2000, p. 42)',
        'História em quadrinhos com Suriá, menina que vive em um circo, e outras crianças; o humor da sequência de cinco quadros envolve um leão do circo.', True),
    'PS2014-TX03': ('Texto 03 – letra da canção “O circo”, de Sidney Miller',
        'Letra de canção não reproduzida (direitos autorais). Trata da chegada e da animação do circo, até que uma ventania atinge a lona e encerra a festa.', True),
    'PS2015-TX05': ('Texto I – “Lenda das Cataratas” (portal Cataratas do Iguaçu)',
        'Lenda caingangue sobre a origem das Cataratas do Iguaçu: Naipi, filha do cacique Igobi, era consagrada ao deus-serpente M’Boy, mas fugiu de canoa com o guerreiro Tarobá. '
        'Furioso, M’Boy abriu uma enorme fenda no rio, formando as cataratas; Naipi foi transformada em rocha e Tarobá em palmeira à beira do abismo, vigiados para sempre pelo deus.', True),
    'PS2015-TX07': ('Texto III – infográfico “Gigante pela própria natureza” (Gazeta do Povo, especial Itaipu 30 anos)',
        'Infográfico sobre a produtividade da usina de Itaipu: produção anual de energia ao longo dos anos, participação de Itaipu na produção energética brasileira em 2013 '
        'e comparação da potência instalada com as maiores hidrelétricas do Brasil e do mundo.', True),
    'PS2015-TX08': ('Texto IV – letra da canção “Planeta Água”, de Guilherme Arantes',
        'Letra de canção não reproduzida (direitos autorais). Exalta a água em seus diversos caminhos na natureza — fontes, riachos, rios, cachoeiras, lagos e chuva — e sua importância para a vida.', False),
    'PS2016-TX06': ('Texto VI – “Os Jogos Olímpicos” (Projeto Teláris: História – 6º ano, Ática, 2012, com adaptações)',
        'Trecho de livro didático: a Grécia Antiga era formada por cidades-estados independentes e rivais, frequentemente em guerra (como na Guerra do Peloponeso); '
        'os Jogos Olímpicos, realizados em Olímpia em honra a Zeus, eram ocasião de trégua e de união entre os gregos.', True),
    'PS2016-TX07': ('Texto VII – infográfico “4 coisas que você precisa saber sobre a Rio 2016” (blog appairj)',
        'Texto misto (verbal e visual). Informações da parte verbal: a escolha do Rio de Janeiro como sede foi feita na 121ª Sessão do COI, em Copenhague, em 2 de outubro de 2009; '
        'é a primeira vez que a América do Sul sedia os Jogos; o evento ocorre em agosto, com abertura e encerramento no Maracanã; serão 28 modalidades e 42 esportes, dois a mais que em 2012.', True),
    'PS2017-TX04': ('Texto 4 – história em quadrinhos “Você sabia? Festas Juninas”, Turma da Mônica (Mauricio de Sousa), páginas 1 a 8',
        'HQ informativa em que personagens da Turma da Mônica, em clima de festa junina, apresentam a origem das festas e de seus elementos (fogueira, santos populares, quadrilha, comidas típicas).', True),
    'PS2017-TX05': ('Texto 5 – letra da canção “Festa do interior”, de Moraes Moreira e Abel Silva',
        'Letra de canção não reproduzida (direitos autorais). Evoca, com saudade, uma festa junina do interior: estrelas, fogueira, fogos e danças típicas.', False),
    'PS2018-TX04': ('Texto I – “Bruxas não existem”, de Moacyr Scliar',
        'O narrador lembra que, quando garoto, ele e os amigos acreditavam que uma velha vizinha, Ana Custódio, era bruxa, e se divertiam incomodando-a. Certa manhã, tentam jogar um bode morto '
        'pela janela da casa dela; a mulher aparece com um cabo de vassoura, os meninos fogem e o narrador cai e quebra a perna. A “bruxa”, ex-enfermeira, improvisa uma tala com o cabo da vassoura '
        'e o leva para casa. Desde então, ele deixa de acreditar em bruxas e torna-se amigo da senhora.', True),
    'PS2018-TX06B': ('Texto II – tirinha de Calvin e Haroldo (Bill Watterson)',
        'Tirinha sobre o medo: Calvin, deitado, precisa ir ao banheiro, mas tem certeza de que os monstros debaixo da cama vão pegá-lo assim que puser o pé no chão.', True),
    'PS2018-TX07': ('Texto III – “Medo”, de Ana Lúcia Santana',
        'Texto expositivo sobre o medo: sensação natural que pode proteger diante de perigos reais, mas que, quando excessiva, paralisa e se torna patológica (como na síndrome do pânico); '
        'a autora defende transformar o medo em estímulo para ações construtivas.', False),
    'PS2019-TX01': ('Texto I – “Blusão da moda”, crônica de Flávio José Cardozo',
        'O narrador vê na vitrine um blusão de lã de que gosta e entra na loja. O dono, muito prestativo, só tem a peça exposta, que fica pequena, mas insiste em convencê-lo de que o blusão se usa justo '
        'e de que a lã estica. O narrador sai sem o blusão, comparando ironicamente o comerciante a personagens de As mil e uma noites.', True),
    'PS2019-TX02': ('Texto II – tirinha de Calvin e Haroldo (Bill Watterson)',
        'Calvin quer uma camiseta com logotipo de marca e acaba percebendo, com ironia, que ela o transformaria em um anúncio ambulante pago por ele mesmo.', True),
    'PS2019-TX03': ('Texto III – anúncio publicitário antigo da Caloi (“Não esqueça a minha Caloi”)',
        'Anúncio de Natal dirigido a crianças: um personagem pede que a criança recorte sua figura e a espalhe pela casa para que ninguém se esqueça de que ela quer uma bicicleta Caloi; '
        'menciona ainda um sorteio de uma Mobylette.', True),
    'PS2019-TX04': ('Texto IV – “Consumo infantil”, de Eliene Percília (Brasil Escola, adaptado)',
        'Texto expositivo sobre a influência do consumismo sobre as crianças, especialmente em datas comemorativas; destaca o papel dos pais em mostrar que o importante é quem a pessoa é, '
        'e não o que consome, e termina com dicas práticas (levar a criança às compras do dia a dia, negociar antes o que será comprado etc.).', False),
    'PS2020-TX01': ('“Valores humanos – uma referência que devemos possuir no dia a dia” (blog JRM Coaching, com adaptação)',
        'Texto expositivo que define valores humanos (honestidade, respeito, responsabilidade, tolerância, humildade etc.) como guias para o modo de agir e pensar e defende que são essenciais '
        'para a convivência pacífica e para tornar as pessoas mais dignas, perseverantes e felizes.', False),
    'PS2020-TX02': ('“O menino que mentia” (fábula atribuída a Esopo; versão sem indicação de fonte)',
        'Um menino pastor engana duas vezes os vizinhos gritando que um lobo atacava suas ovelhas; quando o lobo aparece de verdade, ninguém acredita nele e o rebanho é perdido.', False),
    'PS2020-TX03': ('Tirinhas (imagens) – fontes indicadas na prova: guiaecologico.wordpress.com e abcdoabc.com.br',
        'Duas tirinhas que servem de base às questões 6 a 8 (imagens não reproduzidas).', True),
    'PS2020-TX04': ('“Menina passarinho”, poema de Ferreira Gullar',
        'Poema curto em que o eu lírico compara uma menina a um passarinho que pousa de mansinho em sua mão e traz alegria; ele sabe que ela vai partir, mas fica a lembrança feliz do encontro.', False),
    'PS2020-TX05': ('Textos I e II – campanha do Instituto Mano Down e texto do Ministério da Saúde sobre doação de sangue',
        'O Texto I relata que, com a pandemia de Covid-19, o Instituto Mano Down suspendeu as atividades presenciais, passou a atender on-line, perdeu cerca de R$ 30 mil em receitas e lançou uma campanha '
        'colaborativa. O Texto II incentiva a doação regular de sangue, lembrando que uma única doação pode beneficiar até quatro vidas.', True),
    'PS2020-TX07': ('Letra do Hino à Bandeira Nacional (Olavo Bilac / Francisco Braga)',
        'Letra de hino não transcrita neste banco; está disponível em fontes oficiais (por exemplo, o portal da Presidência da República).', False),
    'PS2021-TX01': ('“A disciplina do amor”, de Lygia Fagundes Telles (Nova Fronteira, 1980)',
        'Na França, durante a Segunda Guerra Mundial, um cachorro esperava diariamente o dono voltar do trabalho na mesma esquina. O jovem é convocado e não volta, mas o cão continua indo à esquina '
        'todos os dias, durante anos, até envelhecer e morrer ali, à espera.', False),
    'PS2021-TX02': ('Cartaz (imagem) sobre os benefícios da leitura',
        'Cartaz com nove itens numerados que apresentam benefícios da leitura e recomendam ler alguns minutos por dia (imagem não reproduzida).', True),
    'PS2021-TX04': ('Letra da canção “O caderno”, de Toquinho e Mutinho',
        'Letra de canção não reproduzida (direitos autorais). O caderno fala em primeira pessoa com a criança e promete acompanhá-la, como amigo e confidente, dos primeiros rabiscos até a vida adulta.', False),
    'PS2022-TX01': ('“Tiradentes – um sonho de liberdade”, cordel de Zé Maria de Fortaleza e Arievaldo Viana (trechos)',
        'Cordel que narra a vida de Joaquim José da Silva Xavier, o Tiradentes: o nascimento no distrito de Pombal, no século XVIII; o apelido ligado à profissão de dentista aprendida com o padrinho; '
        'a carreira militar; e o sonho de libertar o Brasil Colônia da opressão portuguesa.', False),
    'PS2022-TX02': ('A mala de Hana: uma história real, de Karen Levine (Melhoramentos, 2007), trecho',
        'Hana, menina judia durante a ocupação nazista, enfrenta restrições cada vez maiores (parques, esportes, escola) e vai perdendo as amigas, inclusive a melhor amiga, Maria. '
        'Com o irmão George, enterra uma garrafa com papéis sobre suas tristezas, o que alivia um pouco aquele dia.', False),
    'PS2022-TX03': ('“Publicitários buscam cara nova para a terceira idade”, de Denize Guerra (O Estado de S. Paulo, 23/1/2013, adaptado)',
        'Reportagem sobre publicitários que querem substituir o pictograma do idoso curvado e de bengala por uma imagem ativa, como um bonequinho correndo; cita a ultramaratonista Lucina, de 68 anos, '
        'cuja neta dizia na escola que a avó dela era a mais bonita porque corria.', True),
    'PS2022-TX04': ('“Patriotismo” (site economy-pedia, com adaptação)',
        'Texto expositivo que define patriotismo como sentimento positivo em relação à pátria, estimulado por símbolos (hino, bandeira, heróis), e lista características como a valorização da cultura, '
        'a defesa da nação e o respeito às demais nações e aos imigrantes.', False),
    'PS2022-TX05': ('“Passagem da noite”, poema de Carlos Drummond de Andrade (trecho com lacunas)',
        'Trecho de poema em que o eu lírico afirma sentir a noite não só do lado de fora, mas dentro de si, como desânimo; as lacunas do trecho são o objeto da questão.', False),
    'PS2022-TX06': ('“Os símbolos nacionais do Brasil” (Diário Escola, com adaptação) e letra do Hino à Bandeira',
        'O texto informa que os Símbolos Nacionais foram instituídos pela Lei nº 5.700/1971 (Bandeira Nacional, Hino Nacional, Armas Nacionais e Selo Nacional), que devem ser respeitados por todos, '
        'e que o Dia dos Símbolos Nacionais é 18 de setembro. Acompanha imagem e a letra do Hino à Bandeira (Olavo Bilac / Francisco Braga), não transcrita aqui.', True),
    'PS2023-TX01': ('“Por que a educação é importante?” (site Mudes, com adaptação)',
        'Texto expositivo que apresenta a educação como essencial para a formação das pessoas e a transformação da sociedade, destaca o papel da escola no ensino de qualidade e na socialização '
        'e afirma que a educação vai além da sala de aula, desenvolvendo pensamento crítico, valores éticos e cidadania.', True),
    'PS2023-TX04': ('Cartaz (imagem) elaborado por uma professora — base das questões 13 e 14',
        'Cartaz com lista de atitudes e comportamentos associados a ser educado na escola (imagem não reproduzida).', True),
    'PS2024-TX01': ('“Disciplina ou motivação: qual o segredo para o sucesso?” (blog Rock Content, com adaptação)',
        'Texto que diferencia motivação (“vontade de fazer”, ligada ao estado emocional) de disciplina (“precisar fazer”, constância mesmo sem vontade) e conclui que a disciplina é mais decisiva '
        'para o sucesso, embora seja preciso equilíbrio para evitar o esgotamento.', True),
    'PS2024-TX02': ('“Disciplina na infância” (site Patronato PLBM)',
        'Texto com dicas para os pais ajudarem os filhos a desenvolver disciplina desde cedo, como estabelecer rotinas, que dão ordem e previsibilidade e promovem autonomia e responsabilidade.', True),
    'PS2024-TX03': ('“A cigarra e a formiga” (fábula de Esopo, versão do site Turminha, com adaptação)',
        'No verão, a cigarra canta e toca violão e convida a formiga a se divertir, mas a formiga continua guardando comida. No inverno, faminta, a cigarra pede ajuda; a formiga a repreende '
        '(“Pois agora dance!”) e fecha a porta, e a cigarra compreende seu erro.', True),
    'PS2025-TX01': ('“Falando sobre respeito”, de E eu com isso?! Aprendendo sobre respeito (Brian Moses e Mike Gordon, Scipione, 1999, adaptado)',
        'Texto infantil que explica os sentidos de respeito: admiração, atenção e cuidado, ouvir opiniões diferentes, considerar os sentimentos dos outros, respeitar a privacidade '
        'e as regras de convivência na escola.', True),
    'PS2025-TX02': ('“As coelhinhas que não sabiam respeitar” (site Guia Infantil)',
        'O coelho Serapio, respeitoso com todos, tenta ensinar às netas Serafina e Séfora, que zombavam dos outros animais, o valor do respeito; com uma lição prática, mostra que as ofensas '
        'deixam marcas que não se apagam por completo, mesmo depois do pedido de desculpas.', True),
    'PS2025-TX03': ('Cartaz (imagem) — base das questões 9 e 10',
        'Cartaz de campanha sobre respeito (imagem não reproduzida).', True),
    'PS2025-TX04': ('“O respeito aos Símbolos Nacionais” (editorial do Jornal Cruzeiro, 2022)',
        'Editorial que lembra que os Símbolos Nacionais (Bandeira, Hino, Armas e Selo) são instituídos por lei e têm regras de uso — como o andamento e a forma de execução do Hino '
        'e os cuidados com a Bandeira, que deve ficar iluminada à noite; bandeiras desgastadas são incineradas em cerimônia em 19 de novembro.', False),
    'PS2025-TX05': ('“Canção”, poema de Cecília Meireles (com lacunas)',
        'Poema em que o eu lírico põe seu sonho num navio, abre o mar com as mãos para que ele naufrague e chora por ele; as lacunas do texto são o objeto da questão.', False),
    'PS2026-TX01': ('Texto I – “Esportes para o desenvolvimento” (UNICEF Brasil, adaptado)',
        'O texto contrapõe o esporte de alto rendimento, focado na competição e na superação de limites, à proposta do UNICEF: o esporte como atividade divertida, segura e inclusiva, '
        'em que todas as crianças e adolescentes podem jogar juntos, independentemente de habilidade, gênero, deficiência ou origem, contribuindo para seu desenvolvimento.', True),
    'PS2026-TX03': ('Texto III – “Esporte e saúde” (blog Genera, adaptado)',
        'Texto que apresenta benefícios físicos, mentais e emocionais da prática esportiva, afirma que pessoas de todas as idades podem praticá-la respeitando seus limites e recomenda '
        'orientação adequada e a escolha de uma modalidade agradável e segura.', False),
    'PS2026-TX04': ('Texto IV – “O esporte como espaço de aprendizagem” (site Querubins, adaptado)',
        'O texto defende que o esporte, além da saúde física, contribui para a formação humana: ensina a respeitar regras, colaborar, assumir responsabilidades, trabalhar em equipe '
        'e lidar com vitórias e derrotas, formando pessoas mais responsáveis e cooperativas.', False),
}

# Questões originais baseadas em letras de canções: citações longas da letra são suprimidas.
LYRIC_Q = {f'PS2014-LP-{n:02d}' for n in range(7, 11)} | {f'PS2015-LP-{n:02d}' for n in range(15, 21)} | \
          {f'PS2017-LP-{n:02d}' for n in range(24, 28)} | {'PS2021-LP-10', 'PS2021-LP-11'}
