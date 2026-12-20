import { Screen } from "./ui";

export const Legal = ({ title, sections }: { title: string; sections: [string, string][] }) => (
  <Screen title={title} intro="Draft for the Banao Express competition. It will be reviewed before a public launch.">
    {sections.map(([heading, text]) => (
      <section key={heading}>
        <h2 className="text-xl font-bold text-espresso">{heading}</h2>
        <p className="mt-1 text-mocha">{text}</p>
      </section>
    ))}
  </Screen>
);
