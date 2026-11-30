import { MessageHandlerDependencies } from './types';

export class FilterArgsHandler {
  constructor(
    private dependencies: MessageHandlerDependencies,
    private isLoaded: () => boolean,
  ) {}

  private ensureLoaded(): void {
    if (!this.isLoaded()) {
      throw new Error('Service not loaded');
    }
  }

  public requestFilterArgs(idx: number): Promise<void> {
    this.ensureLoaded();
    return this.dependencies.send({
      type: 'filter_args_details',
      idx,
    });
  }

  public async updateFilterArg(
    idx: number,
    name: string,
    argName: string,
    newValue: string | number | boolean | null,
  ): Promise<void> {
    this.ensureLoaded();

    try {
      this.log(
        `Updating argument '${argName}' for filter ${name} (idx=${idx}) to value: ${newValue}`,
      );

      await this.dependencies.send({
        type: 'update_arg',
        idx,
        name,
        argName,
        newValue,
      });

      this.log(
        `Successfully updated argument '${argName}' for filter ${name} (idx=${idx})`,
      );
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : String(error);
      this.log(
        `Error updating filter argument '${argName}' for ${name} (idx=${idx}): ${errorMessage}`,
        'stderr',
      );
      throw error;
    }
  }

  private log(message: string, type: 'stdout' | 'stderr' = 'stdout'): void {
    if (type === 'stderr') {
      console.error(message);
    } else {
      console.log(message);
    }
  }
}
