async (page) => {
  for (const [provider,model] of [['gemini','gemini-2.5-flash'],['anthropic','claude-sonnet-4-5'],['openai','gpt-4.1-mini'],['openrouter','openai/gpt-4.1-mini']]) {
    await page.getByRole('combobox',{name:'Dostawca AI',exact:true}).selectOption(provider);
    if(await page.getByRole('textbox',{name:'Identyfikator modelu',exact:true}).inputValue()!==model)throw Error('Incorrect model: '+provider);
  }
  await page.getByRole('combobox',{name:'Sposób korzystania',exact:true}).selectOption('subscription');
  await page.getByRole('combobox',{name:'Dostawca AI',exact:true}).selectOption('openai');
  if(await page.getByRole('textbox',{name:'Klucz API'}).count())throw Error('API key visible in subscription mode');
  await page.getByRole('button',{name:'Zapisz ustawienia',exact:true}).click();
  console.log('PASS provider settings and subscription mode without API key');
}
